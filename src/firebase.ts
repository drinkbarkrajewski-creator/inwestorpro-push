import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  setPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
  Auth,
} from 'firebase/auth';
import {
  initializeFirestore,
  doc,
  setDoc,
  onSnapshot,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { CurrencyRates, Transaction, UserGoals } from './types/investment';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId
);

function createPersistentAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    // Fallback if auth instance was already initialized in this module context
    const existing = getAuth(app);
    void setPersistence(existing, browserLocalPersistence).catch(() => {});
    return existing;
  }
}

export const auth = createPersistentAuth();
export const googleProvider = new GoogleAuthProvider();

const AUTH_PROFILE_STORAGE_KEY = 'inwestorpro_auth_profile_v1';

export interface CachedAuthProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export function getCachedAuthProfile(): CachedAuthProfile | null {
  try {
    const raw = localStorage.getItem(AUTH_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.uid === 'string' && parsed.uid.length > 0) {
      return {
        uid: parsed.uid,
        email: typeof parsed.email === 'string' ? parsed.email : null,
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : null,
        photoURL: typeof parsed.photoURL === 'string' ? parsed.photoURL : null,
      };
    }
  } catch {
    // ignore storage read errors
  }
  return null;
}

export function saveCachedAuthProfile(user: Pick<User, 'uid' | 'email' | 'displayName' | 'photoURL'>) {
  try {
    const profile: CachedAuthProfile = {
      uid: user.uid,
      email: user.email || null,
      displayName: user.displayName || null,
      photoURL: user.photoURL || null,
    };
    localStorage.setItem(AUTH_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage write errors
  }
}

export function clearCachedAuthProfile() {
  try {
    localStorage.removeItem(AUTH_PROFILE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

// Unique per-tab session ID to distinguish local echoes from remote devices
export const CLIENT_SESSION_ID = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isPermissionDeniedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: string } | null)?.code || '';
  return (
    code === 'permission-denied' ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('PERMISSION_DENIED')
  );
}

/**
 * Recursively removes keys with `undefined` values so Firestore setDoc never rejects.
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

// Test connection on boot
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase connection check: offline or awaiting initial online state.');
    }
  }
}
testConnection();

export interface UserCloudPortfolio {
  userId: string;
  transactions: Transaction[];
  goals?: UserGoals;
  rates?: CurrencyRates;
  freeCashPLN?: number;
  lastUpdated: string;
  clientUpdatedAtMs?: number;
  clientSessionId?: string;
  mutationSeq?: number;
}

export interface PortfolioSnapshotPayload {
  data: UserCloudPortfolio | null;
  hasPendingWrites: boolean;
  fromCache: boolean;
}

interface QueuedSavePayload {
  userId: string;
  data: {
    transactions: Transaction[];
    goals?: UserGoals;
    rates?: CurrencyRates;
    freeCashPLN?: number;
    mutationSeq?: number;
    clientUpdatedAtMs?: number;
  };
}

// Serialized per-user write queue so rapid deletes/edits never execute out of order
const writeQueues = new Map<
  string,
  {
    inFlight: boolean;
    pending: QueuedSavePayload['data'] | null;
    waiters: Array<{ resolve: () => void; reject: (err: unknown) => void }>;
  }
>();

export function hasPendingCloudWrite(userId: string): boolean {
  const q = writeQueues.get(userId);
  return Boolean(q && (q.inFlight || q.pending !== null));
}

async function executeCloudWrite(userId: string, data: QueuedSavePayload['data']): Promise<void> {
  const path = `users/${userId}/portfolio/main`;
  try {
    const nowMs = data.clientUpdatedAtMs ?? Date.now();
    const portfolioDoc = stripUndefinedDeep<UserCloudPortfolio>({
      userId,
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
      goals: data.goals,
      rates: data.rates,
      freeCashPLN: data.freeCashPLN ?? 0,
      lastUpdated: new Date(nowMs).toISOString(),
      clientUpdatedAtMs: nowMs,
      clientSessionId: CLIENT_SESSION_ID,
      mutationSeq: data.mutationSeq ?? 0,
    });
    // Full document replacement ensures deleted transactions or fields never persist via merge
    await setDoc(doc(db, 'users', userId, 'portfolio', 'main'), portfolioDoc);
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Cloud save failed (will remain saved locally):', err);
    throw err;
  }
}

/**
 * Serialized portfolio save: guarantees latest state wins and writes never overtake each other.
 */
export function saveUserPortfolioToCloud(
  userId: string,
  data: QueuedSavePayload['data']
): Promise<void> {
  let entry = writeQueues.get(userId);
  if (!entry) {
    entry = { inFlight: false, pending: null, waiters: [] };
    writeQueues.set(userId, entry);
  }

  entry.pending = data;

  return new Promise<void>((resolve, reject) => {
    entry!.waiters.push({ resolve, reject });

    if (entry!.inFlight) {
      return;
    }

    const drain = async () => {
      while (entry && entry.pending !== null) {
        entry.inFlight = true;
        const nextData = entry.pending;
        const batchWaiters = entry.waiters.splice(0, entry.waiters.length);
        entry.pending = null;

        try {
          await executeCloudWrite(userId, nextData);
          batchWaiters.forEach((w) => w.resolve());
        } catch (err) {
          batchWaiters.forEach((w) => w.reject(err));
        }
      }
      if (entry) {
        entry.inFlight = false;
        if (entry.pending === null && entry.waiters.length === 0) {
          writeQueues.delete(userId);
        }
      }
    };

    void drain();
  });
}

/**
 * Subscribes to realtime updates of user portfolio from Firestore
 */
export function subscribeToUserPortfolio(
  userId: string,
  onData: (snapshot: PortfolioSnapshotPayload) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/portfolio/main`;
  return onSnapshot(
    doc(db, 'users', userId, 'portfolio', 'main'),
    (snap) => {
      onData({
        data: snap.exists() ? (snap.data() as UserCloudPortfolio) : null,
        hasPendingWrites: snap.metadata.hasPendingWrites,
        fromCache: snap.metadata.fromCache,
      });
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.GET, path);
      }
      if (onError) onError(error);
    }
  );
}

/**
 * Helper to log in with Google via popup with permanent local persistence
 */
export async function loginWithGoogle(): Promise<User> {
  try {
    await setPersistence(auth, indexedDBLocalPersistence);
  } catch {
    await setPersistence(auth, browserLocalPersistence).catch(() => {});
  }

  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;

  saveCachedAuthProfile(user);

  // Save/update basic user profile
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        userId: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
        photoURL: user.photoURL || '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (e) {
    console.warn('Could not update user profile doc:', e);
  }

  return user;
}

/**
 * Helper to log out (manual action only)
 */
export async function logoutUser(): Promise<void> {
  clearCachedAuthProfile();
  await signOut(auth);
}


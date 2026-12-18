import React, { useState, useEffect, useRef } from 'react';
import {
  CurrencyRates,
  FXValuationConfig,
  PortfolioSummary,
  Transaction,
  TransactionType,
  UserGoals,
} from './types/investment';
import {
  DEFAULT_CURRENCY_RATES,
  DEFAULT_PPK_DATA,
  DEFAULT_TRANSACTIONS,
  DEFAULT_USER_GOALS,
} from './data/defaultData';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  CachedAuthProfile,
  clearCachedAuthProfile,
  CLIENT_SESSION_ID,
  getCachedAuthProfile,
  hasPendingCloudWrite,
  loginWithGoogle,
  logoutUser,
  saveCachedAuthProfile,
  saveUserPortfolioToCloud,
  subscribeToUserPortfolio,
} from './firebase';
import {
  calculateBondValues,
  calculateETFValues,
  calculatePortfolioSummary,
  formatPercent,
  formatPLN,
  getTodayISODate,
  safeFixed,
  safeNum,
} from './utils/calculations';
import { Header } from './components/Header';
import { SummaryCards } from './components/SummaryCards';
import { GoalProgress } from './components/GoalProgress';
import { UnifiedGoalsBar } from './components/UnifiedGoalsBar';
import { TargetAllocationWidget } from './components/TargetAllocationWidget';
import { HistoricalGrowthChart } from './components/HistoricalGrowthChart';
import { FinancialFreedomView } from './components/FinancialFreedomView';
import { BondsModule } from './components/BondsModule';
import { ETFModule } from './components/ETFModule';
import { AllocationCharts } from './components/AllocationCharts';
import { DataManagementView } from './components/DataManagementView';
import { TransactionModal } from './components/TransactionModal';
import { GoalSettingsModal } from './components/GoalSettingsModal';
import { BrokerScreenshotModal, XtbImportMetadata } from './components/BrokerScreenshotModal';
import { CrashProtectionBoundary } from './components/CrashProtectionBoundary';
import { UnifiedAssetsView } from './components/UnifiedAssetsView';
import { DomainModal } from './components/DomainModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LimitsAndBondCalendar } from './components/LimitsAndBondCalendar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { AccumulatedDividendsView } from './components/AccumulatedDividendsView';
import { PPKModule } from './components/PPKModule';
import {
  Shield,
  Layers,
  ArrowRight,
  TrendingUp,
  Clock,
  Sparkles,
  ExternalLink,
  Edit2,
  Trash2,
  Camera,
  Plus,
  RotateCcw,
} from 'lucide-react';

const STORAGE_KEYS = {
  TRANSACTIONS: 'inwestorpro_transactions_v1',
  GOALS: 'inwestorpro_goals_v1',
  RATES: 'inwestorpro_rates_v1',
  INITIALIZED: 'inwestorpro_initialized_v1',
};

interface PortfolioSnapshot {
  transactions: Transaction[];
  goals: UserGoals;
  rates: CurrencyRates;
}

function persistSnapshotToLocalStorage(snapshot: PortfolioSnapshot) {
  try {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(snapshot.transactions));
    localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(snapshot.goals));
    localStorage.setItem(STORAGE_KEYS.RATES, JSON.stringify(snapshot.rates));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
    if (snapshot.transactions.length === 0) {
      localStorage.removeItem('inwestorpro_transactions_backup');
    } else {
      localStorage.setItem('inwestorpro_transactions_backup', JSON.stringify(snapshot.transactions));
    }
  } catch (e) {
    console.error('Failed to save portfolio to localStorage', e);
  }
}

function sanitizeTransaction(raw: any): Transaction {
  const safeQty = Math.max(0, safeNum(raw?.quantity, 0));
  const safePrice = Math.max(0, safeNum(raw?.purchasePrice, 0));
  const safeCurr: any = ['PLN', 'EUR', 'USD', 'GBP'].includes(raw?.currency) ? raw.currency : 'PLN';
  const safeRate = safeNum(raw?.exchangeRateAtPurchase, 1.0) || 1.0;
  const safeDate =
    typeof raw?.date === 'string' && !Number.isNaN(new Date(raw.date).getTime())
      ? raw.date
      : getTodayISODate();
  const base: Transaction = {
    ...raw,
    id: String(raw?.id || `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    type: raw?.type === 'bond' || raw?.type === 'gold' ? raw.type : 'etf',
    date: safeDate,
    ticker: String(raw?.ticker || 'ETF'),
    name: String(raw?.name || raw?.ticker || 'Pozycja'),
    quantity: safeQty,
    purchasePrice: safePrice,
    currency: safeCurr,
    exchangeRateAtPurchase: safeRate,
    commission: safeNum(raw?.commission, 0),
    accountType: raw?.accountType || 'IKE',
  };
  if (base.type !== 'bond' && raw?.etfDetails) {
    base.etfDetails = {
      ...raw.etfDetails,
      ticker: raw.etfDetails.ticker || base.ticker,
      currency: raw.etfDetails.currency || safeCurr,
      currentPrice: Math.max(0, safeNum(raw.etfDetails.currentPrice, safePrice)),
    };
  }
  return base;
}

function ensureUniqueTransactionIds(list: Transaction[]): Transaction[] {
  const seen = new Set<string>();
  return list.map((rawTx, idx) => {
    const clean = sanitizeTransaction(rawTx);
    let candidate = clean.id;
    if (!candidate || seen.has(candidate)) {
      candidate = `${candidate || 'tx'}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
    }
    seen.add(candidate);
    return candidate === clean.id ? clean : { ...clean, id: candidate };
  });
}

export default function App() {
  // Load state from localStorage or defaults
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        // Automatically purge old 70k demo data (tx-edo-1 / EDO1034)
        const hasOld70kSeed =
          Array.isArray(parsed) &&
          parsed.some((t: any) => t.id === 'tx-edo-1' || t.ticker === 'EDO1034');
        if (!hasOld70kSeed && Array.isArray(parsed)) {
          return ensureUniqueTransactionIds(parsed);
        }
      } else if (localStorage.getItem(STORAGE_KEYS.INITIALIZED) === '1') {
        return [];
      }
    } catch (e) {
      console.error('Failed to load transactions', e);
    }
    return ensureUniqueTransactionIds(DEFAULT_TRANSACTIONS);
  });

  const [goals, setGoals] = useState<UserGoals>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.GOALS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.annualGoalPLN === 35000 && parsed.annualSavedSoFarPLN === 18500) {
          return DEFAULT_USER_GOALS;
        }
        return {
          ...DEFAULT_USER_GOALS,
          ...parsed,
          ppk: {
            ...DEFAULT_PPK_DATA,
            ...(parsed.ppk || {}),
            history: Array.isArray(parsed.ppk?.history) ? parsed.ppk.history : [],
          },
        };
      }
    } catch (e) {
      console.error('Failed to load goals', e);
    }
    return DEFAULT_USER_GOALS;
  });

  const [rates, setRates] = useState<CurrencyRates>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.RATES);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_CURRENCY_RATES,
          ...parsed,
          GBP: parsed.GBP || DEFAULT_CURRENCY_RATES.GBP,
          USD: parsed.USD || DEFAULT_CURRENCY_RATES.USD,
        };
      }
    } catch (e) {
      console.error('Failed to load rates', e);
    }
    return DEFAULT_CURRENCY_RATES;
  });

  // Google Authentication & Cloud Firestore synchronization (permanent session until manual logout)
  const [currentUser, setCurrentUser] = useState<User | null>(() => auth.currentUser);
  const [cachedAuthProfile, setCachedAuthProfile] = useState<CachedAuthProfile | null>(() =>
    getCachedAuthProfile()
  );
  const [authReady, setAuthReady] = useState<boolean>(() => Boolean(auth.currentUser));
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const currentUserRef = useRef<User | null>(auth.currentUser);
  const latestPortfolioRef = useRef<PortfolioSnapshot>({ transactions, goals, rates });
  const localMutationSeqRef = useRef<number>(0);
  const lastLocalMutationAtMsRef = useRef<number>(0);
  const dirtyCloudSyncRef = useRef<boolean>(false);
  const cloudSaveDebounceTimerRef = useRef<number | null>(null);

  currentUserRef.current = currentUser;

  const pendingOfflineSyncRef = useRef<boolean>(false);

  const scheduleCloudUpload = (user: User, immediate: boolean) => {
    dirtyCloudSyncRef.current = true;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      pendingOfflineSyncRef.current = true;
    }
    if (cloudSaveDebounceTimerRef.current !== null) {
      window.clearTimeout(cloudSaveDebounceTimerRef.current);
      cloudSaveDebounceTimerRef.current = null;
    }

    const executeUpload = () => {
      const snap = latestPortfolioRef.current;
      const seqAtSend = localMutationSeqRef.current;
      const msAtSend = lastLocalMutationAtMsRef.current || Date.now();
      saveUserPortfolioToCloud(user.uid, {
        transactions: snap.transactions,
        goals: snap.goals,
        rates: snap.rates,
        freeCashPLN: snap.goals.freeCashPLN ?? 0,
        mutationSeq: seqAtSend,
        clientUpdatedAtMs: msAtSend,
      })
        .then(() => {
          if (localMutationSeqRef.current === seqAtSend) {
            dirtyCloudSyncRef.current = false;
            pendingOfflineSyncRef.current = false;
          }
        })
        .catch((err) => {
          pendingOfflineSyncRef.current = true;
          console.error('Cloud save error (will retry when online):', err);
        });
    };

    if (immediate) {
      executeUpload();
    } else {
      cloudSaveDebounceTimerRef.current = window.setTimeout(() => {
        cloudSaveDebounceTimerRef.current = null;
        executeUpload();
      }, 250);
    }
  };

  useEffect(() => {
    const handleReconnectSync = () => {
      const user = currentUserRef.current;
      if (user && (pendingOfflineSyncRef.current || dirtyCloudSyncRef.current)) {
        pendingOfflineSyncRef.current = false;
        scheduleCloudUpload(user, true);
        showToast('Odzyskano połączenie — zsynchronizowano zmiany offline z chmurą');
      }
    };
    window.addEventListener('online', handleReconnectSync);
    return () => window.removeEventListener('online', handleReconnectSync);
  }, []);

  const commitPortfolioMutation = (
    updater: (prev: PortfolioSnapshot) => PortfolioSnapshot,
    options: { immediate?: boolean } = {}
  ): PortfolioSnapshot => {
    const prev = latestPortfolioRef.current;
    const nextRaw = updater(prev);
    const next: PortfolioSnapshot = {
      transactions:
        nextRaw.transactions === prev.transactions
          ? prev.transactions
          : ensureUniqueTransactionIds(nextRaw.transactions),
      goals: nextRaw.goals,
      rates: nextRaw.rates,
    };

    latestPortfolioRef.current = next;
    localMutationSeqRef.current += 1;
    lastLocalMutationAtMsRef.current = Date.now();

    persistSnapshotToLocalStorage(next);

    if (next.transactions !== prev.transactions) {
      setTransactions(next.transactions);
    }
    if (next.goals !== prev.goals) {
      setGoals(next.goals);
    }
    if (next.rates !== prev.rates) {
      setRates(next.rates);
    }

    const user = currentUserRef.current;
    if (user) {
      scheduleCloudUpload(user, Boolean(options.immediate));
    }

    return next;
  };

  useEffect(() => {
    let unsubscribeFirestore: (() => void) | null = null;
    let isMounted = true;

    if (typeof auth.authStateReady === 'function') {
      void auth
        .authStateReady()
        .then(() => {
          if (isMounted) setAuthReady(true);
        })
        .catch(() => {
          if (isMounted) setAuthReady(true);
        });
    }

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      // Always clean up any previous snapshot listener before updating/re-subscribing
      if (unsubscribeFirestore) {
        unsubscribeFirestore();
        unsubscribeFirestore = null;
      }

      currentUserRef.current = user;
      setCurrentUser(user);
      setAuthReady(true);

      if (user) {
        const profile: CachedAuthProfile = {
          uid: user.uid,
          email: user.email || null,
          displayName: user.displayName || null,
          photoURL: user.photoURL || null,
        };
        saveCachedAuthProfile(profile);
        setCachedAuthProfile(profile);
        setIsCloudSyncing(true);
        // Real-time synchronization across devices (phone & PC)
        unsubscribeFirestore = subscribeToUserPortfolio(
          user.uid,
          ({ data: cloudData, hasPendingWrites, fromCache }) => {
            setIsCloudSyncing(false);

            // 1. Ignore optimistic local echoes from our own pending setDoc
            if (hasPendingWrites) {
              return;
            }

            // 2. Never overwrite while local edits/deletes are waiting to finish uploading
            if (dirtyCloudSyncRef.current || hasPendingCloudWrite(user.uid)) {
              return;
            }

            if (cloudData) {
              // 3. Reject stale echoes from our own tab session
              if (cloudData.clientSessionId === CLIENT_SESSION_ID) {
                const cloudSeq = cloudData.mutationSeq ?? 0;
                if (cloudSeq <= localMutationSeqRef.current) {
                  return;
                }
              }

              // 4. Reject snapshots older than a mutation the user made locally in this session
              if (
                localMutationSeqRef.current > 0 &&
                (cloudData.clientUpdatedAtMs ?? 0) < lastLocalMutationAtMsRef.current
              ) {
                return;
              }

              const cloudTxs = Array.isArray(cloudData.transactions)
                ? ensureUniqueTransactionIds(cloudData.transactions)
                : [];
              const prevSnap = latestPortfolioRef.current;
              const nextGoals = cloudData.goals
                ? {
                    ...DEFAULT_USER_GOALS,
                    ...cloudData.goals,
                    ppk: {
                      ...DEFAULT_PPK_DATA,
                      ...(cloudData.goals.ppk || {}),
                      history: Array.isArray(cloudData.goals.ppk?.history)
                        ? cloudData.goals.ppk.history
                        : [],
                    },
                    ...(cloudData.freeCashPLN !== undefined
                      ? { freeCashPLN: safeNum(cloudData.freeCashPLN, 0) }
                      : {}),
                  }
                : prevSnap.goals;
              const nextRates = cloudData.rates
                ? { ...DEFAULT_CURRENCY_RATES, ...cloudData.rates }
                : prevSnap.rates;

              const nextSnap: PortfolioSnapshot = {
                transactions: cloudTxs,
                goals: nextGoals,
                rates: nextRates,
              };

              latestPortfolioRef.current = nextSnap;
              persistSnapshotToLocalStorage(nextSnap);
              setTransactions(cloudTxs);
              if (cloudData.goals) setGoals(nextGoals);
              if (cloudData.rates) setRates(nextRates);
            } else if (!fromCache) {
              // Server confirmed no Firestore doc exists yet — initialize cloud doc from local state
              scheduleCloudUpload(user, true);
            }
          },
          (err) => {
            setIsCloudSyncing(false);
            console.error('Firestore subscription error:', err);
          }
        );
      } else {
        setIsCloudSyncing(false);
        dirtyCloudSyncRef.current = false;
        if (cloudSaveDebounceTimerRef.current !== null) {
          window.clearTimeout(cloudSaveDebounceTimerRef.current);
          cloudSaveDebounceTimerRef.current = null;
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      if (unsubscribeFirestore) unsubscribeFirestore();
      if (cloudSaveDebounceTimerRef.current !== null) {
        window.clearTimeout(cloudSaveDebounceTimerRef.current);
        cloudSaveDebounceTimerRef.current = null;
      }
    };
  }, []);

  const [activeTab, setActiveTab] = useState<
    'overview' | 'assets' | 'bonds' | 'etf' | 'ppk' | 'dividends' | 'fire' | 'allocation' | 'data'
  >('overview');

  // Modals state
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [modalInitialType, setModalInitialType] = useState<TransactionType>('bond');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isScreenshotModalOpen, setIsScreenshotModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [isDomainModalOpen, setIsDomainModalOpen] = useState(false);
  const [isRefreshingMarket, setIsRefreshingMarket] = useState(false);

  // Undo deletion & Toast notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastDeletedTx, setLastDeletedTx] = useState<Transaction | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  const fxConfig: FXValuationConfig = {
    fxFeePercent: goals.xtbFxFeePercent,
    valuationOffsetPLN: goals.xtbValuationOffsetPLN,
  };

  // Portfolio calculations
  const summary = calculatePortfolioSummary(
    transactions,
    rates,
    goals.expectedInflationPercent,
    fxConfig
  );

  // Transaction handlers
  const handleSaveTransaction = (tx: Transaction) => {
    const cleanTx = sanitizeTransaction(tx);
    const isEdit = Boolean(editingTransaction);
    commitPortfolioMutation(
      (prev) => ({
        ...prev,
        transactions: isEdit
          ? prev.transactions.map((item) => (item.id === cleanTx.id ? cleanTx : item))
          : [cleanTx, ...prev.transactions],
      }),
      { immediate: true }
    );
    showToast(isEdit ? `Zaktualizowano pozycję ${cleanTx.ticker}` : `Dodano ${cleanTx.ticker} do portfela`);
    setEditingTransaction(null);
  };

  const handleDeleteTransaction = (id: string) => {
    const tx = latestPortfolioRef.current.transactions.find((t) => t.id === id);
    if (tx) {
      setLastDeletedTx(tx);
    }
    if (editingTransaction?.id === id) {
      setEditingTransaction(null);
      setIsTransactionModalOpen(false);
    }
    commitPortfolioMutation(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.filter((item) => item.id !== id),
      }),
      { immediate: true }
    );
    showToast(`Usunięto ${tx?.ticker || 'pozycję'} z portfela`);
  };

  const handleUndoDelete = () => {
    if (lastDeletedTx) {
      const restored = sanitizeTransaction(lastDeletedTx);
      commitPortfolioMutation(
        (prev) => ({
          ...prev,
          transactions: prev.transactions.some((p) => p.id === restored.id)
            ? prev.transactions
            : [restored, ...prev.transactions],
        }),
        { immediate: true }
      );
      showToast(`Przywrócono ${lastDeletedTx.ticker}`);
      setLastDeletedTx(null);
    }
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTransaction(tx);
    setModalInitialType(tx.type);
    setIsTransactionModalOpen(true);
  };

  const handleOpenAddModal = (targetType: TransactionType = 'bond') => {
    setEditingTransaction(null);
    setModalInitialType(targetType);
    setIsTransactionModalOpen(true);
  };

  const handleUpdateETFPrice = (id: string, newPrice: number) => {
    commitPortfolioMutation(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => {
          if (t.id === id) {
            return {
              ...t,
              etfDetails: {
                ...t.etfDetails,
                ticker: t.etfDetails?.ticker || t.ticker,
                currency: t.etfDetails?.currency || t.currency,
                currentPrice: newPrice,
              },
            };
          }
          return t;
        }),
      }),
      { immediate: true }
    );
    showToast(`Zaktualizowano cenę rynkową ETF: ${safeFixed(newPrice, 2)}`);
  };

  const handleImportScannedTransactions = (
    newTxs: Transaction[],
    currentPrices?: Record<string, number> | number,
    metadata?: XtbImportMetadata
  ) => {
    const pricesMap: Record<string, number> = {};
    if (typeof currentPrices === 'number' && newTxs[0]) {
      pricesMap[newTxs[0].ticker] = currentPrices;
    } else if (currentPrices && typeof currentPrices === 'object') {
      Object.assign(pricesMap, currentPrices);
    }

    const hasNewTxs = Array.isArray(newTxs) && newTxs.length > 0;
    const hasPriceUpdates = Object.keys(pricesMap).length > 0;
    const hasOverrideUpdates = Boolean(
      metadata?.exchangeRateOverridesByPosId &&
        Object.keys(metadata.exchangeRateOverridesByPosId).length > 0
    );
    const hasTxUpdates = Boolean(
      metadata?.transactionUpdates && metadata.transactionUpdates.length > 0
    );
    const hasMetaUpdates =
      metadata &&
      (metadata.freeCashPLN !== undefined || metadata.annualSavedSoFarPLN !== undefined);

    if (!hasNewTxs && !hasPriceUpdates && !hasMetaUpdates && !hasOverrideUpdates && !hasTxUpdates) {
      return;
    }

    let addedCount = 0;
    let skippedCount = 0;

    commitPortfolioMutation(
      (prev) => {
        let nextTxs = prev.transactions;

        if (hasNewTxs || hasPriceUpdates || hasOverrideUpdates || hasTxUpdates) {
          const uniqueNewTxs = hasNewTxs
            ? newTxs.filter((newTx) => {
                const isDuplicate = prev.transactions.some((oldTx) => {
                  if (newTx.xtbPositionId && oldTx.xtbPositionId) {
                    return (
                      String(oldTx.xtbPositionId).trim() === String(newTx.xtbPositionId).trim()
                    );
                  }
                  return (
                    oldTx.ticker === newTx.ticker &&
                    oldTx.date === newTx.date &&
                    Math.abs(oldTx.quantity - newTx.quantity) < 0.0005 &&
                    Math.abs(oldTx.purchasePrice - newTx.purchasePrice) < 0.01
                  );
                });
                return !isDuplicate;
              })
            : [];

          skippedCount = hasNewTxs ? newTxs.length - uniqueNewTxs.length : 0;
          addedCount = uniqueNewTxs.length;

          const securedNewTxs: Transaction[] = uniqueNewTxs.map((tx, idx) =>
            sanitizeTransaction({
              ...tx,
              id:
                tx.id && !prev.transactions.some((p) => p.id === tx.id)
                  ? tx.id
                  : `tx_xtb_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
              source: 'xtb_scan' as const,
              isLocked: true,
            })
          );

          let updated = [...securedNewTxs, ...prev.transactions];

          const txUpdatesList = metadata?.transactionUpdates || [];
          const overrides = metadata?.exchangeRateOverridesByPosId || {};

          if (hasPriceUpdates || hasOverrideUpdates || txUpdatesList.length > 0) {
            updated = updated.map((t) => {
              if (t.type !== 'etf') return t;
              const posKey = t.xtbPositionId ? String(t.xtbPositionId).trim() : '';
              const override = posKey ? overrides[posKey] : undefined;

              const matchedUpdate = txUpdatesList.find((u) => {
                if (u.positionId && posKey && String(u.positionId).trim() === posKey) {
                  return true;
                }
                return (
                  t.ticker === u.originalTicker &&
                  t.date === u.originalDate &&
                  Math.abs(t.quantity - u.originalQuantity) < 0.001 &&
                  Math.abs(t.purchasePrice - u.originalPurchasePrice) < 0.02
                );
              });

              if (matchedUpdate) {
                const nextCurrency = matchedUpdate.currency || t.currency;
                const nextCurrPrice =
                  matchedUpdate.currentPrice ??
                  pricesMap[t.ticker] ??
                  t.etfDetails?.currentPrice ??
                  matchedUpdate.purchasePrice;
                return sanitizeTransaction({
                  ...t,
                  date: matchedUpdate.date || t.date,
                  quantity: matchedUpdate.quantity,
                  purchasePrice: matchedUpdate.purchasePrice,
                  currency: nextCurrency,
                  exchangeRateAtPurchase: matchedUpdate.exchangeRate,
                  accountType: matchedUpdate.accountType || t.accountType,
                  fingerprint: `${t.ticker}_${matchedUpdate.date}_${matchedUpdate.quantity}_${matchedUpdate.purchasePrice}`,
                  etfDetails: {
                    ...t.etfDetails,
                    ticker: t.ticker,
                    currency: nextCurrency,
                    currentPrice: nextCurrPrice,
                  },
                });
              }

              const nextCurrency = override?.currency || t.currency;
              const nextRate = override?.exchangeRate ?? t.exchangeRateAtPurchase;
              const nextPrice = pricesMap[t.ticker] ?? t.etfDetails?.currentPrice;

              if (!pricesMap[t.ticker] && !override) return t;

              return sanitizeTransaction({
                ...t,
                currency: nextCurrency,
                exchangeRateAtPurchase: nextRate,
                etfDetails: {
                  ...t.etfDetails,
                  ticker: t.ticker,
                  currency: nextCurrency,
                  currentPrice: nextPrice ?? t.purchasePrice,
                },
              });
            });
          }

          nextTxs = updated;
        }

        const nextGoals =
          hasMetaUpdates && metadata
            ? {
                ...prev.goals,
                ...(metadata.freeCashPLN !== undefined
                  ? { freeCashPLN: metadata.freeCashPLN }
                  : {}),
                ...(metadata.annualSavedSoFarPLN !== undefined
                  ? { annualSavedSoFarPLN: metadata.annualSavedSoFarPLN }
                  : {}),
              }
            : prev.goals;

        return {
          ...prev,
          transactions: nextTxs,
          goals: nextGoals,
        };
      },
      { immediate: true }
    );

    if (addedCount > 0) {
      showToast(
        `Dodano ${addedCount} nowych pozycji z XTB${
          skippedCount > 0 ? ` (pominięto ${skippedCount} duplikatów)` : ''
        } i zapisano parametry!`
      );
    } else if (hasPriceUpdates || hasMetaUpdates || hasOverrideUpdates || hasTxUpdates) {
      showToast('Zapisano zaktualizowane kwoty zakupu, kursy ETF oraz stan gotówki.');
    } else {
      showToast(
        `Wszystkie pozycje (${skippedCount}) znajdują się już w portfelu — brak nowych zakupów.`
      );
    }
  };

  const handleUpdateGoals = (
    partial: Partial<UserGoals>,
    options?: { immediate?: boolean }
  ) => {
    commitPortfolioMutation(
      (prev) => ({
        ...prev,
        goals: { ...prev.goals, ...partial },
      }),
      options
    );
  };

  const handleUpdateRates = (newRates: CurrencyRates) => {
    commitPortfolioMutation((prev) => ({
      ...prev,
      rates: newRates,
    }));
  };

  const handleUpdateInflation = (newInflation: number) => {
    handleUpdateGoals({ expectedInflationPercent: newInflation });
  };

  const buildNextGoalsWithSnapshot = (
    nextTxs: Transaction[],
    nextRates: CurrencyRates,
    baseGoals: UserGoals
  ): UserGoals => {
    const today = getTodayISODate();
    const cfg: FXValuationConfig = {
      fxFeePercent: baseGoals.xtbFxFeePercent,
      valuationOffsetPLN: baseGoals.xtbValuationOffsetPLN,
    };
    const nextSum = calculatePortfolioSummary(
      nextTxs,
      nextRates,
      baseGoals.expectedInflationPercent,
      cfg
    );
    const prevSnaps = Array.isArray(baseGoals.portfolioSnapshots)
      ? baseGoals.portfolioSnapshots.filter((s) => s && s.date && s.date !== today)
      : [];
    const updatedSnaps = [
      ...prevSnaps,
      {
        date: today,
        totalValueGrossPLN: Math.round(nextSum.currentValueGrossPLN),
        investedPLN: Math.round(nextSum.totalInvestedPLN),
      },
    ]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-365);

    return {
      ...baseGoals,
      portfolioSnapshots: updatedSnaps,
    };
  };

  const handleSaveDailySnapshot = () => {
    commitPortfolioMutation(
      (prev) => ({
        ...prev,
        goals: buildNextGoalsWithSnapshot(prev.transactions, prev.rates, prev.goals),
      }),
      { immediate: true }
    );
    showToast('Zapisano dzisiejszy punkt wyceny na wykresie');
  };

  const handleRefreshMarketData = async () => {
    if (isRefreshingMarket) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast('Tryb offline — aktualizacje giełdowe i NBP wymagają połączenia z Internetem');
      return;
    }
    setIsRefreshingMarket(true);
    try {
      const currentTxs = latestPortfolioRef.current.transactions;
      const itemsMap = new Map<string, { ticker: string; currency: string }>();
      for (const tx of currentTxs) {
        if (tx.type === 'etf' || (tx.type === 'gold' && tx.etfDetails)) {
          const ticker = (tx.etfDetails?.ticker || tx.ticker || '').trim().toUpperCase();
          const currency = (tx.etfDetails?.currency || tx.currency || 'USD').trim().toUpperCase();
          if (ticker) {
            const key = `${ticker}|${currency}`;
            if (!itemsMap.has(key)) {
              itemsMap.set(key, { ticker, currency });
            }
          }
        }
      }

      const resp = await fetch('/api/market-quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: Array.from(itemsMap.values()) }),
      });

      if (!resp.ok) {
        throw new Error(`Błąd serwera (${resp.status})`);
      }

      const data = await resp.json();
      if (!data?.success && !data?.rates && !data?.quotes && !data?.goldPricePerGramPLN) {
        throw new Error(data?.error || 'Nie udało się pobrać danych rynkowych');
      }

      const fetchedRates = data.rates as Record<string, number> | null;
      const fetchedQuotes = (data.quotes || {}) as Record<
        string,
        { price: number; currency: string; yahooSymbol: string }
      >;
      const goldPricePerGramPLN =
        typeof data.goldPricePerGramPLN === 'number' && Number.isFinite(data.goldPricePerGramPLN)
          ? data.goldPricePerGramPLN
          : null;
      const fetchedAt =
        typeof data.fetchedAt === 'string' ? data.fetchedAt : new Date().toISOString();

      let updatedAssetsCount = 0;

      commitPortfolioMutation(
        (prev) => {
          const nextRates: CurrencyRates = fetchedRates
            ? {
                PLN: 1.0,
                EUR: safeNum(fetchedRates.EUR, prev.rates.EUR),
                USD: safeNum(fetchedRates.USD, prev.rates.USD),
                GBP: safeNum(fetchedRates.GBP, prev.rates.GBP || 5.2019),
              }
            : prev.rates;

          const nextTransactions = prev.transactions.map((tx) => {
            if (tx.type === 'gold') {
              const tUpper = (tx.etfDetails?.ticker || tx.ticker || '').trim().toUpperCase();
              const cUpper = (tx.etfDetails?.currency || tx.currency || 'PLN').trim().toUpperCase();
              const q = fetchedQuotes[`${tUpper}|${cUpper}`];
              if (q && Number.isFinite(q.price) && q.price > 0) {
                updatedAssetsCount += 1;
                return {
                  ...tx,
                  etfDetails: {
                    ...tx.etfDetails,
                    ticker: tx.etfDetails?.ticker || tx.ticker,
                    currency: tx.etfDetails?.currency || tx.currency,
                    currentPrice: q.price,
                  },
                };
              }
              if (
                goldPricePerGramPLN &&
                goldPricePerGramPLN > 0 &&
                ['GOLD', 'ZLOTO', 'ZŁOTO', 'XAU', 'SZTABKA', 'MONETA'].includes(tUpper)
              ) {
                const divRate = safeNum(nextRates[tx.currency], 1.0) || 1.0;
                const priceInTxCurr = Number((goldPricePerGramPLN / divRate).toFixed(2));
                updatedAssetsCount += 1;
                return {
                  ...tx,
                  etfDetails: {
                    ...tx.etfDetails,
                    ticker: tx.ticker,
                    currency: tx.currency,
                    currentPrice: priceInTxCurr,
                  },
                };
              }
              return tx;
            }

            if (tx.type !== 'etf') {
              return tx;
            }
            const tUpper = (tx.etfDetails?.ticker || tx.ticker || '').trim().toUpperCase();
            const cUpper = (tx.etfDetails?.currency || tx.currency || 'USD').trim().toUpperCase();
            const q = fetchedQuotes[`${tUpper}|${cUpper}`];
            if (!q || !Number.isFinite(q.price) || q.price <= 0) {
              return tx;
            }
            updatedAssetsCount += 1;
            return {
              ...tx,
              etfDetails: {
                ...tx.etfDetails,
                ticker: tx.etfDetails?.ticker || tx.ticker,
                currency: tx.etfDetails?.currency || tx.currency,
                currentPrice: q.price,
              },
            };
          });

          const nextGoals = buildNextGoalsWithSnapshot(nextTransactions, nextRates, {
            ...prev.goals,
            lastMarketSyncAt: fetchedAt,
          });

          return {
            ...prev,
            rates: nextRates,
            transactions: nextTransactions,
            goals: nextGoals,
          };
        },
        { immediate: true }
      );

      const nbpInfo = fetchedRates
        ? `NBP: EUR ${fetchedRates.EUR.toFixed(2)}, USD ${fetchedRates.USD.toFixed(2)}, GBP ${fetchedRates.GBP.toFixed(2)}`
        : 'Kursy NBP bez zmian';
      const goldInfo = goldPricePerGramPLN ? ` · Złoto NBP: ${goldPricePerGramPLN.toFixed(2)} zł/g` : '';
      const errCount = Array.isArray(data.errors) ? data.errors.length : 0;
      showToast(
        `Zaktualizowano ${updatedAssetsCount} wycen · ${nbpInfo}${goldInfo}${
          errCount > 0 ? ` (${errCount} bez notowań)` : ''
        }`
      );
    } catch (err: any) {
      console.error('Market refresh error:', err);
      showToast(err?.message || 'Nie udało się pobrać aktualnych cen z Internetu');
    } finally {
      setIsRefreshingMarket(false);
    }
  };

  // Optional auto-refresh on startup when enabled & stale (>15 min)
  const autoSyncedOnBootRef = useRef(false);
  useEffect(() => {
    if (autoSyncedOnBootRef.current) return;
    autoSyncedOnBootRef.current = true;
    const g = latestPortfolioRef.current.goals;
    if (!g.autoSyncOnOpen) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const lastMs = g.lastMarketSyncAt ? Date.parse(g.lastMarketSyncAt) : 0;
    const isStale = !lastMs || Number.isNaN(lastMs) || Date.now() - lastMs > 15 * 60 * 1000;
    if (isStale) {
      void handleRefreshMarketData();
    }
  }, []);

  const handleResetToDefault = () => {
    setLastDeletedTx(null);
    setEditingTransaction(null);
    setIsTransactionModalOpen(false);
    commitPortfolioMutation(
      () => ({
        transactions: DEFAULT_TRANSACTIONS,
        goals: DEFAULT_USER_GOALS,
        rates: DEFAULT_CURRENCY_RATES,
      }),
      { immediate: true }
    );
    showToast('Przywrócono czysty portfel XTB IKE (8 678,81 zł)');
  };

  const handleLoginGoogle = async () => {
    try {
      const user = await loginWithGoogle();
      const profile: CachedAuthProfile = {
        uid: user.uid,
        email: user.email || null,
        displayName: user.displayName || null,
        photoURL: user.photoURL || null,
      };
      saveCachedAuthProfile(profile);
      setCachedAuthProfile(profile);
      showToast(`Zalogowano na stałe jako ${user.displayName || user.email}.`);
    } catch (e: any) {
      if (e?.code !== 'auth/popup-closed-by-user') {
        showToast('Błąd logowania przez Google. Spróbuj ponownie.');
      }
    }
  };

  const handleLogout = async () => {
    try {
      clearCachedAuthProfile();
      setCachedAuthProfile(null);
      await logoutUser();
      showToast('Wylogowano ręcznie z konta Google');
    } catch (e) {
      console.error('Logout error', e);
    }
  };

  const handleClearAll = () => {
    setLastDeletedTx(null);
    setEditingTransaction(null);
    setIsTransactionModalOpen(false);
    commitPortfolioMutation(
      (prev) => ({
        ...prev,
        transactions: [],
        goals: {
          ...prev.goals,
          freeCashPLN: 0,
          annualSavedSoFarPLN: 0,
        },
      }),
      { immediate: true }
    );
    showToast('Usunięto wszystkie dane portfela (lokalnie i w chmurze)');
  };

  const handleDeleteByDateRange = (fromDate: string, toDate: string): number => {
    const start = fromDate.trim();
    const end = toDate.trim();
    if (!start && !end) return 0;

    const isInRange = (txDate: string) => {
      const d = (txDate || '').slice(0, 10);
      if (!d) return false;
      if (start && d < start) return false;
      if (end && d > end) return false;
      return true;
    };

    const currentTxs = latestPortfolioRef.current.transactions;
    const matchingCount = currentTxs.filter((t) => isInRange(t.date)).length;
    if (matchingCount === 0) return 0;

    setLastDeletedTx(null);
    if (editingTransaction && isInRange(editingTransaction.date)) {
      setEditingTransaction(null);
      setIsTransactionModalOpen(false);
    }

    commitPortfolioMutation(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => !isInRange(t.date)),
      }),
      { immediate: true }
    );

    const rangeLabel =
      start && end ? `${start} – ${end}` : start ? `od ${start}` : `do ${end}`;
    showToast(`Usunięto ${matchingCount} pozycji z zakresu (${rangeLabel})`);
    return matchingCount;
  };

  const handleImportData = (data: {
    transactions: Transaction[];
    goals?: UserGoals;
    rates?: CurrencyRates;
  }) => {
    setLastDeletedTx(null);
    commitPortfolioMutation(
      (prev) => ({
        transactions: data.transactions || [],
        goals: data.goals
          ? {
              ...DEFAULT_USER_GOALS,
              ...data.goals,
              ppk: {
                ...DEFAULT_PPK_DATA,
                ...(data.goals.ppk || {}),
                history: Array.isArray(data.goals.ppk?.history) ? data.goals.ppk.history : [],
              },
            }
          : prev.goals,
        rates: data.rates ? { ...DEFAULT_CURRENCY_RATES, ...data.rates } : prev.rates,
      }),
      { immediate: true }
    );
    showToast('Pomyślnie zaimportowano bazę portfela');
  };

  return (
    <CrashProtectionBoundary
      onResetApp={() => {
        setToastMessage(null);
        setLastDeletedTx(null);
        setEditingTransaction(null);
        setIsTransactionModalOpen(false);
        setActiveTab('overview');
      }}
    >
      <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col font-sans notranslate pb-safe">
      <OfflineIndicator />
      {/* Toast notification with Undo action */}
      {toastMessage && (
        <div
          key="global-toast"
          className="fixed bottom-20 md:bottom-5 right-4 md:right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 border border-emerald-500/50 text-emerald-300 text-xs font-semibold shadow-xl flex items-center gap-3"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          {lastDeletedTx && (
            <button
              type="button"
              onClick={handleUndoDelete}
              className="ml-2 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 font-bold underline cursor-pointer"
            >
              Cofnij
            </button>
          )}
        </div>
      )}

      {/* Top Bar Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenNewTransaction={() =>
          handleOpenAddModal(activeTab === 'etf' ? 'etf' : 'bond')
        }
        onOpenScreenshotScanner={() => setIsScreenshotModalOpen(true)}
        onOpenGoalSettings={() => setIsGoalModalOpen(true)}
        onOpenDomainModal={() => setIsDomainModalOpen(true)}
        rates={rates}
        currentUser={currentUser}
        cachedProfile={cachedAuthProfile}
        authReady={authReady}
        onLoginGoogle={handleLoginGoogle}
        onLogout={handleLogout}
        isCloudSyncing={isCloudSyncing}
        onRefreshMarketData={handleRefreshMarketData}
        isRefreshingMarket={isRefreshingMarket}
        lastMarketSyncAt={goals.lastMarketSyncAt}
      />

      {/* Cloud Sync Announcement & Persistent Session Status */}
      {currentUser ? (
        <div className="bg-slate-950/80 border-b border-slate-800/80 px-3 sm:px-4 py-1.5 text-[11px] font-mono text-slate-400">
          <div className="max-w-7xl w-full mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="text-slate-300 truncate">
                Zalogowano na stałe: <strong className="text-white">{currentUser.email}</strong>
              </span>
              <span className="text-emerald-400 hidden sm:inline shrink-0">
                (Synchronizacja w chmurze aktywna)
              </span>
            </div>
            {isCloudSyncing && (
              <span className="text-cyan-400 text-[10px] shrink-0">Synchronizowanie...</span>
            )}
          </div>
        </div>
      ) : cachedAuthProfile ? (
        <div className="bg-slate-950/80 border-b border-slate-800/80 px-3 sm:px-4 py-1.5 text-[11px] font-mono text-slate-400">
          <div className="max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
              <span className="text-slate-300 truncate">
                {!authReady
                  ? `Przywracanie sesji: ${cachedAuthProfile.email || cachedAuthProfile.displayName || 'Moje konto'}...`
                  : `Zapisana sesja: ${cachedAuthProfile.email || cachedAuthProfile.displayName || 'Moje konto'} (dane zapisane lokalnie)`}
              </span>
            </div>
            {authReady && (
              <button
                type="button"
                onClick={handleLoginGoogle}
                className="px-2.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 font-sans font-semibold text-[11px] transition-colors cursor-pointer shrink-0"
              >
                Odśwież synchronizację w chmurze
              </button>
            )}
          </div>
        </div>
      ) : authReady ? (
        <div className="bg-slate-900/90 border-b border-slate-800 px-3 sm:px-4 py-2 text-xs">
          <div className="max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-slate-200">
              <span>
                <strong>Synchronizacja telefon ↔ komputer:</strong> Zaloguj się raz kontem Google — sesja zostanie zapamiętana na stałe, dopóki sam się nie wylogujesz.
              </span>
            </div>
            <button
              type="button"
              onClick={handleLoginGoogle}
              className="px-3 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <span>Zaloguj się przez Google</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-6 space-y-6">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Strip */}
            <SummaryCards
              summary={summary}
              goals={goals}
              onToggleRealMode={() =>
                handleUpdateGoals({ viewModeReal: !latestPortfolioRef.current.goals.viewModeReal })
              }
              transactions={transactions}
              rates={rates}
              onUpdateGoals={handleUpdateGoals}
              onRefreshMarketData={handleRefreshMarketData}
              isRefreshingMarket={isRefreshingMarket}
              onOpenPPK={() => setActiveTab('ppk')}
            />

            {/* HISTORICAL PORTFOLIO GROWTH LINE CHART (TRANSACTION-BASED) */}
            <HistoricalGrowthChart
              transactions={transactions}
              rates={rates}
              inflationRate={goals.expectedInflationPercent}
              fxConfig={fxConfig}
              snapshots={goals.portfolioSnapshots}
              onSaveSnapshot={handleSaveDailySnapshot}
            />

            {/* ACCUMULATED DIVIDENDS: HISTORY, YEAR-END ESTIMATE & MULTI-YEAR FORECAST */}
            <AccumulatedDividendsView
              transactions={transactions}
              rates={rates}
              goals={goals}
              fxConfig={fxConfig}
              onUpdateGoals={handleUpdateGoals}
              onOpenAddETF={() => handleOpenAddModal('etf')}
            />

            {/* THE UNIFIED MULTI-MILESTONE GOALS TIMELINE BAR */}
            <UnifiedGoalsBar
              summary={summary}
              goals={goals}
              onUpdateGoals={handleUpdateGoals}
            />

            {/* TARGET ALLOCATION & SMART REBALANCING CASHFLOW ADVISOR */}
            <TargetAllocationWidget
              summary={summary}
              goals={goals}
              onUpdateGoals={handleUpdateGoals}
              transactions={transactions}
              rates={rates}
            />

            {/* ANNUAL TAX SHELTER LIMITS (IKE/IKZE) & BOND CALENDAR */}
            <LimitsAndBondCalendar
              transactions={transactions}
              goals={goals}
              rates={rates}
              onOpenSettings={() => setIsGoalModalOpen(true)}
              onAddBond={() => handleOpenAddModal('bond')}
            />

            {/* Quick Transactions List */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Zarejestrowane Transakcje w Portfelu ({transactions.length})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Kliknij wiersz, aby edytować, lub użyj ikon po prawej, aby usunąć pozycję
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setIsScreenshotModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-300 bg-cyan-950/80 border border-cyan-700/60 hover:bg-cyan-900/60 rounded-lg transition-colors cursor-pointer"
                    title="Zczytaj zakupy ze zrzutu ekranu XTB"
                  >
                    <Camera className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Zczytaj z XTB</span>
                  </button>

                  <button
                    onClick={() => handleOpenAddModal('etf')}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-cyan-400" />
                    <span>+ Dodaj ETF</span>
                  </button>

                  <button
                    onClick={() => handleOpenAddModal('bond')}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>+ Dodaj Obligację</span>
                  </button>

                  <button
                    onClick={() => handleOpenAddModal('gold')}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-400" />
                    <span>+ Dodaj Złoto</span>
                  </button>
                </div>
              </div>

              {transactions.length === 0 ? (
                <div
                  key="overview-empty-portfolio"
                  className="p-8 text-center rounded-xl bg-slate-950/40 border border-slate-800 space-y-3"
                >
                  <p className="text-sm text-slate-400">Portfel jest pusty.</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenAddModal('bond')}
                      className="px-4 py-2 rounded-lg bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Dodaj pierwszą obligację
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAddModal('etf')}
                      className="px-4 py-2 rounded-lg bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Dodaj pierwszy ETF
                    </button>
                    <button
                      type="button"
                      onClick={handleResetToDefault}
                      className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer transition-colors"
                    >
                      Przywróć portfel XTB IKE (8,6k zł)
                    </button>
                  </div>
                </div>
              ) : (
                <div key="overview-transactions-table" className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-950/80 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Typ</th>
                        <th className="py-2.5 px-3">Data</th>
                        <th className="py-2.5 px-3">Ticker / Nazwa</th>
                        <th className="py-2.5 px-3 text-right">Ilość</th>
                        <th className="py-2.5 px-3 text-right">Cena</th>
                        <th className="py-2.5 px-3 text-right">Zainwestowano (PLN)</th>
                        <th className="py-2.5 px-3 text-right">Wycena Netto</th>
                        <th className="py-2.5 px-3 text-right">Wynik Netto</th>
                        <th className="py-2.5 px-3 text-center">Akcje</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                      {transactions.map((t) => {
                        let invested = 0;
                        let currentNet = 0;
                        let profitNet = 0;

                        if (t.type === 'bond' && t.bondDetails) {
                          const bRes = calculateBondValues(
                            t.bondDetails,
                            t.quantity,
                            t.date,
                            goals.expectedInflationPercent,
                            getTodayISODate(),
                            t.accountType
                          );
                          invested = bRes.nominalInvested;
                          currentNet = bRes.currentValueNet;
                          profitNet = bRes.accruedInterestNet;
                        } else if (t.type === 'etf') {
                          const eRes = calculateETFValues(t, rates, fxConfig);
                          invested = eRes.nominalInvestedPLN;
                          currentNet = eRes.nominalInvestedPLN + eRes.profitNetPLN;
                          profitNet = eRes.profitNetPLN;
                        } else if (t.type === 'gold') {
                          const exRate = safeNum(rates[t.currency], 1.0) || 1.0;
                          const pExRate = safeNum(t.exchangeRateAtPurchase, exRate) || exRate;
                          invested = t.quantity * t.purchasePrice * pExRate + (t.commission || 0);
                          const curPrice = safeNum(t.etfDetails?.currentPrice, t.purchasePrice);
                          const fxFeePct = t.currency !== 'PLN' ? safeNum(fxConfig.fxFeePercent, 0) : 0;
                          const grossVal = t.quantity * curPrice * exRate * (1 - fxFeePct / 100);
                          const pGross = grossVal - invested;
                          const isSheltered = t.accountType === 'IKE' || t.accountType === 'IKZE';
                          profitNet = pGross > 0 ? (isSheltered ? pGross : pGross * 0.81) : pGross;
                          currentNet = invested + profitNet;
                        }

                        return (
                          <tr
                            key={t.id}
                            className="hover:bg-slate-800/40 transition-colors group"
                          >
                            <td
                              className="py-2.5 px-3 cursor-pointer"
                              onClick={() => handleEditTransaction(t)}
                            >
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  t.type === 'bond'
                                    ? 'bg-emerald-950 border border-emerald-500/40 text-emerald-300'
                                    : t.type === 'gold'
                                    ? 'bg-amber-950 border border-amber-500/40 text-amber-300'
                                    : 'bg-cyan-950 border border-cyan-500/40 text-cyan-300'
                                }`}
                              >
                                {t.type === 'bond' ? 'Obligacja' : t.type === 'gold' ? 'Złoto' : 'ETF'}
                              </span>
                            </td>
                            <td
                              className="py-2.5 px-3 text-slate-400 cursor-pointer"
                              onClick={() => handleEditTransaction(t)}
                            >
                              {t.date}
                            </td>
                            <td
                              className="py-2.5 px-3 cursor-pointer"
                              onClick={() => handleEditTransaction(t)}
                            >
                              <div className="font-bold text-white">{t.ticker}</div>
                              <div className="text-[11px] text-slate-400 font-sans truncate max-w-xs">
                                {t.name}
                              </div>
                            </td>
                            <td
                              className="py-2.5 px-3 text-right text-slate-200 cursor-pointer"
                              onClick={() => handleEditTransaction(t)}
                            >
                              {t.quantity} {t.type === 'bond' ? 'szt.' : t.type === 'gold' ? 'j./g' : 'j.'}
                            </td>
                            <td
                              className="py-2.5 px-3 text-right text-slate-300 cursor-pointer"
                              onClick={() => handleEditTransaction(t)}
                            >
                              {safeFixed(t.purchasePrice, 2)} {t.currency}
                            </td>
                            <td
                              className="py-2.5 px-3 text-right text-slate-300 cursor-pointer"
                              onClick={() => handleEditTransaction(t)}
                            >
                              {formatPLN(invested, false)}
                            </td>
                            <td
                              className="py-2.5 px-3 text-right font-bold text-white cursor-pointer"
                              onClick={() => handleEditTransaction(t)}
                            >
                              {formatPLN(currentNet, false)}
                            </td>
                            <td
                              className="py-2.5 px-3 text-right cursor-pointer"
                              onClick={() => handleEditTransaction(t)}
                            >
                              <span
                                className={`font-semibold ${
                                  profitNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {profitNet >= 0 ? '+' : ''}
                                {formatPLN(profitNet, false)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEditTransaction(t);
                                  }}
                                  className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
                                  title="Edytuj transakcję"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteTransaction(t.id);
                                  }}
                                  className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800 transition-colors cursor-pointer"
                                  title="Usuń transakcję"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: UNIFIED ASSETS & HISTORY ("Moje Aktywa") */}
        {activeTab === 'assets' && (
          <UnifiedAssetsView
            transactions={transactions}
            rates={rates}
            goals={goals}
            summary={summary}
            onOpenAddModal={(targetType) => handleOpenAddModal(targetType || 'bond')}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onOpenScreenshotScanner={() => setIsScreenshotModalOpen(true)}
          />
        )}

        {/* TAB 3: FINANCIAL FREEDOM (FIRE) */}
        {activeTab === 'fire' && (
          <FinancialFreedomView
            summary={summary}
            goals={goals}
            onUpdateGoals={handleUpdateGoals}
          />
        )}

        {/* TAB 3: BONDS MODULE */}
        {activeTab === 'bonds' && (
          <BondsModule
            transactions={transactions}
            goals={goals}
            onOpenNewBond={() => handleOpenAddModal('bond')}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onUpdateInflation={handleUpdateInflation}
          />
        )}

        {/* TAB 4: ETF MODULE */}
        {activeTab === 'etf' && (
          <ETFModule
            transactions={transactions}
            rates={rates}
            goals={goals}
            onUpdateGoals={handleUpdateGoals}
            onOpenNewETF={() => handleOpenAddModal('etf')}
            onOpenScreenshotScanner={() => setIsScreenshotModalOpen(true)}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onUpdateETFPrice={handleUpdateETFPrice}
            onUpdateRates={handleUpdateRates}
            onRefreshMarketData={handleRefreshMarketData}
            isRefreshingMarket={isRefreshingMarket}
          />
        )}

        {/* TAB 4A: PPK (PRACOWNICZE PLANY KAPITAŁOWE) */}
        {activeTab === 'ppk' && (
          <PPKModule
            goals={goals}
            onUpdateGoals={handleUpdateGoals}
            onNotify={showToast}
          />
        )}

        {/* TAB 4B: DEDICATED ACCUMULATED DIVIDENDS VIEW */}
        {activeTab === 'dividends' && (
          <AccumulatedDividendsView
            transactions={transactions}
            rates={rates}
            goals={goals}
            fxConfig={fxConfig}
            onUpdateGoals={handleUpdateGoals}
            onOpenAddETF={() => handleOpenAddModal('etf')}
          />
        )}

        {/* TAB 5: ALLOCATION */}
        {activeTab === 'allocation' && (
          <div className="space-y-6">
            <TargetAllocationWidget
              summary={summary}
              goals={goals}
              onUpdateGoals={handleUpdateGoals}
              transactions={transactions}
              rates={rates}
            />
            <AllocationCharts
              summary={summary}
              transactions={transactions}
              rates={rates}
              fxConfig={fxConfig}
            />
          </div>
        )}

        {/* TAB 6: DATA MANAGEMENT */}
        {activeTab === 'data' && (
          <DataManagementView
            transactions={transactions}
            goals={goals}
            rates={rates}
            onImportData={handleImportData}
            onResetToDefault={handleResetToDefault}
            onClearAll={handleClearAll}
            onDeleteByDateRange={handleDeleteByDateRange}
            onOpenXtbImporter={() => setIsScreenshotModalOpen(true)}
          />
        )}
      </main>

      {/* Transaction Modal (Add / Edit) */}
      <TransactionModal
        isOpen={isTransactionModalOpen}
        onClose={() => {
          setIsTransactionModalOpen(false);
          setEditingTransaction(null);
        }}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onOpenScreenshotScanner={() => {
          setIsTransactionModalOpen(false);
          setIsScreenshotModalOpen(true);
        }}
        editTransaction={editingTransaction}
        initialType={modalInitialType}
      />

      {/* Broker Screenshot Scanner Modal (XTB OCR) */}
      <BrokerScreenshotModal
        isOpen={isScreenshotModalOpen}
        onClose={() => setIsScreenshotModalOpen(false)}
        onImportTransactions={handleImportScannedTransactions}
        existingTransactions={transactions}
        rates={rates}
        existingFreeCashPLN={goals.freeCashPLN}
        existingAnnualSavedPLN={goals.annualSavedSoFarPLN}
      />

      {/* Goal Settings Modal */}
      <GoalSettingsModal
        isOpen={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
        goals={goals}
        onSave={(newGoals) => {
          commitPortfolioMutation(
            (prev) => ({ ...prev, goals: newGoals }),
            { immediate: true }
          );
          showToast('Zaktualizowano cele i parametry');
        }}
      />

      {/* Domain & Hosting Info Modal */}
      <DomainModal
        isOpen={isDomainModalOpen}
        onClose={() => setIsDomainModalOpen(false)}
      />

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/70 py-6 pb-24 md:pb-6 text-center text-xs text-slate-500 font-mono">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span>InwestorPro · Osobisty Tracker ETF i Obligacji Skarbowych</span>
            <button
              onClick={() => setIsDomainModalOpen(true)}
              className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer text-[11px]"
              title="Informacje o domenie i dostępie w przeglądarce"
            >
              Domena & PWA
            </button>
            <button
              onClick={() => setActiveTab('overview')}
              className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer text-[11px]"
              title="Bezpieczny powrót do głównego pulpitu"
            >
              Resetuj do menu
            </button>
          </div>
          <span>Dane przechowywane lokalnie w pamięci Twojej przeglądarki</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onRefreshMarketData={handleRefreshMarketData}
        isRefreshingMarket={isRefreshingMarket}
        onOpenScreenshotScanner={() => setIsScreenshotModalOpen(true)}
        onOpenGoalSettings={() => setIsGoalModalOpen(true)}
      />
      </div>
    </CrashProtectionBoundary>
  );
}

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeAppOrigin(rawOrigin?: string, fallbackOrigin = 'https://inwestorpro.app'): string {
  if (!rawOrigin) return fallbackOrigin;
  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // ignore invalid origin
  }
  return fallbackOrigin;
}

export function buildAppleMobileConfig(targetUrl: string): { filename: string; content: string } {
  const safeUrl = normalizeAppOrigin(targetUrl);
  const iconPath = path.resolve(process.cwd(), 'public', 'apple-touch-icon.png');
  let iconBase64 = '';
  if (fs.existsSync(iconPath)) {
    iconBase64 = fs.readFileSync(iconPath).toString('base64');
  }

  const clipUuid = crypto.randomUUID().toUpperCase();
  const profileUuid = crypto.randomUUID().toUpperCase();

  const iconBlock = iconBase64
    ? `        <key>Icon</key>
        <data>${iconBase64}</data>`
    : '';

  const content = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
${iconBlock}
      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>InwestorPro</string>
      <key>PayloadDescription</key>
      <string>Instaluje aplikację InwestorPro jako pełnoekranowy program na ekranie głównym iPhone’a.</string>
      <key>PayloadDisplayName</key>
      <string>InwestorPro (Aplikacja)</string>
      <key>PayloadIdentifier</key>
      <string>app.inwestorpro.webclip</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>${clipUuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXml(safeUrl)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Profil instalacyjny aplikacji InwestorPro na iPhone i iPad (tryb pełnoekranowy bez paska Safari).</string>
  <key>PayloadDisplayName</key>
  <string>InwestorPro — Portfel Inwestycyjny</string>
  <key>PayloadIdentifier</key>
  <string>app.inwestorpro.profile</string>
  <key>PayloadOrganization</key>
  <string>InwestorPro</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${profileUuid}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;

  return {
    filename: 'InwestorPro.mobileconfig',
    content,
  };
}

// Standard CRC-32 lookup table for ZIP archive creation
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntryInput {
  name: string;
  data: Buffer;
}

export function buildZipBuffer(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '');
    const nameBuf = Buffer.from(cleanName, 'utf8');
    const rawData = entry.data;
    const crc = crc32(rawData);
    const deflated = zlib.deflateRawSync(rawData);
    const useDeflate = deflated.length < rawData.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : rawData;

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed to extract (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8); // Compression method
    localHeader.writeUInt16LE(0, 10); // Mod time
    localHeader.writeUInt16LE(0x5421, 12); // Mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra field len

    localParts.push(localHeader, nameBuf, payload);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function collectFilesRecursively(dir: string, baseRelative = ''): ZipEntryInput[] {
  const results: ZipEntryInput[] = [];
  if (!fs.existsSync(dir)) return results;

  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, item.name);
    const rel = baseRelative ? `${baseRelative}/${item.name}` : item.name;
    // Skip internal chat attachment screenshots
    if (rel.includes('assets/aistudio')) continue;

    if (item.isDirectory()) {
      results.push(...collectFilesRecursively(abs, rel));
    } else if (item.isFile()) {
      results.push({
        name: rel,
        data: fs.readFileSync(abs),
      });
    }
  }
  return results;
}

export function buildCapacitorMobileZip(): { filename: string; buffer: Buffer } {
  const entries: ZipEntryInput[] = [];

  const capPackageJson = {
    name: 'inwestorpro-mobile',
    version: '1.0.0',
    private: true,
    description: 'InwestorPro — natywna paczka mobilna iOS (.ipa) i Android (.apk) oparta na Capacitor',
    scripts: {
      'cap:sync': 'npx cap sync',
      'cap:ios': 'npx cap add ios && npx cap sync ios',
      'cap:android': 'npx cap add android && npx cap sync android',
    },
    dependencies: {
      '@capacitor/core': '^6.1.2',
    },
    devDependencies: {
      '@capacitor/cli': '^6.1.2',
      '@capacitor/ios': '^6.1.2',
      '@capacitor/android': '^6.1.2',
    },
  };

  const capacitorConfig = {
    appId: 'app.inwestorpro.tracker',
    appName: 'InwestorPro',
    webDir: 'www',
    server: {
      androidScheme: 'https',
      iosScheme: 'https',
    },
    ios: {
      contentInset: 'automatic',
      backgroundColor: '#0B0F17',
    },
  };

  const workflowYaml = `name: Build InwestorPro iOS (.ipa) & Android (.apk)

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build-ios-ipa:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm install
      - run: npx cap add ios
      - run: npx cap sync ios
      - name: Build Unsigned .ipa for AltStore / SideStore / Sideloadly
        run: |
          cd ios/App
          xcodebuild -workspace App.xcworkspace -scheme App -configuration Release -sdk iphoneos -archivePath build/App.xcarchive archive CODE_SIGN_IDENTITY="" CODE_SIGNING_REQUIRED=NO CODE_SIGNING_ALLOWED=NO
          mkdir -p Payload
          cp -r build/App.xcarchive/Products/Applications/App.app Payload/
          zip -r ../../InwestorPro-iPhone.ipa Payload
      - uses: actions/upload-artifact@v4
        with:
          name: InwestorPro-iPhone-IPA
          path: InwestorPro-iPhone.ipa

  build-android-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'
      - run: npm install
      - run: npx cap add android
      - run: npx cap sync android
      - name: Build Debug APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug
      - uses: actions/upload-artifact@v4
        with:
          name: InwestorPro-Android-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
`;

  const readmePl = `INWESTORPRO — PACZKA NATYWNEJ APLIKACJI MOBILNEJ (iOS / ANDROID)
==================================================================

Ta paczka zawiera gotową, skompilowaną aplikację webową (katalog www/)
oraz pełną konfigurację Capacitor + automatyczny skrypt budowy .ipa / .apk.

DLACZEGO NIE MOŻNA POBRAĆ GOTOWEGO PLIKU .IPA BEZPOŚREDNIO Z INTERNETU?
Apple wymaga, aby każdy plik .ipa dla iPhone’a został skompilowany w Xcode
na systemie macOS i podpisany certyfikatem Apple (inaczej iPhone odrzuci instalację).

CO MASZ DO WYBORU:

OPCJA 1 — NAJSZYBSZA NA IPHONE (BEZ KOMPUTERA I BEZ KABLA):
- Pobierz z aplikacji plik "InwestorPro.mobileconfig" i zainstaluj profil
  w: Ustawienia -> Pobrano profil -> Zainstaluj
- LUB w Safari na iPhonie wejdź w aplikację -> Udostępnij -> Do ekranu początkowego.
W obu przypadkach dostajesz ikonę InwestorPro na pulpicie iPhone’a bez paska Safari
oraz pełny tryb offline!

OPCJA 2 — PRAWIDZIWY PLIK .IPA NA IPHONE (BEZ PŁATNEGO KONTA APPLE DEVELOPER):
1. Wrzuć zawartość tego archiwum .zip do prywatnego repozytorium na GitHubie.
2. Wejdź w zakładkę Actions -> "Build InwestorPro iOS (.ipa) & Android (.apk)" -> Run workflow.
3. GitHub bezpłatnie skompiluje na swoim serwerze macOS gotowy plik "InwestorPro-iPhone.ipa"
   (oraz "app-debug.apk" dla Androida).
4. Pobrany plik "InwestorPro-iPhone.ipa" zainstalujesz na swoim iPhonie darmowym
   narzędziem AltStore / SideStore / Sideloadly (albo przez własny Mac + Xcode).

OPCJA 3 — BUDOWA LOKALNA NA MAC (XCODE):
  npm install
  npx cap add ios
  npx cap sync ios
  npx cap open ios
`;

  entries.push(
    { name: 'package.json', data: Buffer.from(JSON.stringify(capPackageJson, null, 2), 'utf8') },
    { name: 'capacitor.config.json', data: Buffer.from(JSON.stringify(capacitorConfig, null, 2), 'utf8') },
    { name: '.github/workflows/build-mobile.yml', data: Buffer.from(workflowYaml, 'utf8') },
    { name: 'README-INSTALACJA.txt', data: Buffer.from(readmePl, 'utf8') }
  );

  // Embed compiled ./dist into www/ so Capacitor packages the exact offline app bundle
  const distDir = path.resolve(process.cwd(), 'dist');
  const distFiles = collectFilesRecursively(distDir, 'www');
  if (distFiles.length > 0) {
    entries.push(...distFiles);
  } else {
    const publicDir = path.resolve(process.cwd(), 'public');
    entries.push(...collectFilesRecursively(publicDir, 'www'));
    const rootIndex = path.resolve(process.cwd(), 'index.html');
    if (fs.existsSync(rootIndex)) {
      entries.push({ name: 'www/index.html', data: fs.readFileSync(rootIndex) });
    }
  }

  return {
    filename: 'InwestorPro-Mobile-Projekt.zip',
    buffer: buildZipBuffer(entries),
  };
}

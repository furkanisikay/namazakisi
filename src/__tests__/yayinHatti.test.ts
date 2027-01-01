/**
 * Yayın hattı nöbetçisi: sürüm etiketi yalnız APK'nın derlendiği ağacı gösterir, etiketli uçtan
 * ikinci sürüm kesilmez, üretilemeyen iOS paketi işi düşürür ve mağaza betikleri yanlış sürümü
 * seçmez. Kabuk blokları iş akışından okunup yerel bir git deposunda koşar (ağ yok).
 */
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const { surumAdiEslesir } = require('../../scripts/play-surum-adi.js') as {
  surumAdiEslesir: (ad: string | undefined, surum: string) => boolean;
};
const { notSurumunuDenetle } = require('../../scripts/app-store-kayit-denetle.js') as {
  notSurumunuDenetle: (surum: string) => void;
};
const { NOT_SURUMU } = require('../../scripts/app-store-dilleri.js') as { NOT_SURUMU: string };

const { editSilinirseYenile } = require('../../scripts/play-tekrar.js') as {
  editSilinirseYenile: (is: () => Promise<unknown>, secenek?: { deneme?: number; bekleMs?: number }) => Promise<unknown>;
};

const KOK = path.resolve(__dirname, '../..');
const isAkisi = (ad: string) => fs.readFileSync(path.join(KOK, '.github/workflows', ad), 'utf8').replace(/\r\n/g, '\n');

/** Adı verilen adımın `run: |` bloğu; `${{ ... }}` ifadeleri `degerler`den doldurulur. */
function adimBetigi(dosya: string, adim: string, degerler: Record<string, string> = {}): string {
  const satirlar = isAkisi(dosya).split('\n');
  const bas = satirlar.findIndex((s) => s.includes('- name:') && s.includes(adim));
  const run = satirlar.findIndex((s, i) => i > bas && /^ {8}run: \|$/.test(s));
  if (bas < 0 || run < 0) throw new Error(`${dosya}: "${adim}" adımı bulunamadı`);
  const govde: string[] = [];
  for (const s of satirlar.slice(run + 1)) {
    if (s.trim() && !s.startsWith(' '.repeat(10))) break;
    govde.push(s.slice(10));
  }
  return govde.join('\n').replace(/\$\{\{\s*(.+?)\s*\}\}/g, (_, ifade: string) => {
    if (!(ifade in degerler)) throw new Error(`değeri verilmemiş ifade: ${ifade}`);
    return degerler[ifade];
  });
}

// pre-push kancası GIT_DIR verir; silinmezse denemenin git komutları gerçek depoya yazardı.
const ORTAM = Object.fromEntries(Object.entries(process.env).filter(([ad]) => !ad.startsWith('GIT_'))) as NodeJS.ProcessEnv;

const bash = (betik: string, cwd: string, env: Record<string, string> = {}) =>
  spawnSync('bash', ['-e', '-c', betik], { cwd, encoding: 'utf8', env: { ...ORTAM, ...env } });

// Koşucu Linux'tur; Windows geliştirme makinesindeki bash bu denemenin konusu değil.
const kabukta = process.platform === 'win32' ? describe.skip : describe;

kabukta('sürüm commit ve etiketi', () => {
  let kok: string;
  let kosucu: string;
  let gelistirici: string;
  const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: 'pipe', env: ORTAM }).trim();
  const yaz = (cwd: string, dosya: string, icerik: string) => {
    fs.mkdirSync(path.dirname(path.join(cwd, dosya)), { recursive: true });
    fs.writeFileSync(path.join(cwd, dosya), icerik);
  };
  const kimlik = (cwd: string) => {
    git(cwd, 'config', 'user.name', 'deneme');
    git(cwd, 'config', 'user.email', 'deneme@example.com');
  };
  const birlestir = (dosya: string, icerik: string, mesaj: string) => {
    yaz(gelistirici, dosya, icerik);
    git(gelistirici, 'add', '-A');
    git(gelistirici, 'commit', '-qm', mesaj);
    git(gelistirici, 'push', '-q', 'origin', 'master');
  };
  const SURUM_DOSYALARI = ['package.json', 'package-lock.json', 'app.json', 'android/app/build.gradle', 'src/core/constants/UygulamaSabitleri.ts', 'CHANGELOG.md'];
  const surumKes = (surum: string) => {
    for (const d of SURUM_DOSYALARI) yaz(kosucu, d, `sürüm ${surum}\n`);
    yaz(kosucu, 'android/gradle.properties', 'temel\nCI ayarı\n'); // commit'lenmeyen CI değişikliği
    return bash(
      adimBetigi('android-build.yml', 'Commit ve Tag (Release)', {
        'github.ref_name': 'master',
        'steps.version.outputs.version': surum,
        'steps.version.outputs.version_tag': `v${surum}`,
      }),
      kosucu,
    );
  };
  const surumGerekliMi = (surumVar: boolean) => {
    const cikti = path.join(kok, 'cikti');
    const kutu = path.join(kok, 'bin');
    fs.writeFileSync(cikti, '');
    yaz(kutu, 'gh', `#!/bin/sh\nexit ${surumVar ? 0 : 1}\n`);
    fs.chmodSync(path.join(kutu, 'gh'), 0o755);
    const r = bash(adimBetigi('android-build.yml', 'Dalın ucu zaten sürümlendi mi'), kok, {
      PATH: `${kutu}:${process.env.PATH}`,
      GITHUB_OUTPUT: cikti,
      DEPO: 'a/b',
      DEPO_URL: path.join(kok, 'uzak.git'),
      DAL: 'master',
    });
    expect(r.status).toBe(0);
    return fs.readFileSync(cikti, 'utf8').trim();
  };

  beforeEach(() => {
    kok = fs.mkdtempSync(path.join(os.tmpdir(), 'yayin-'));
    kosucu = path.join(kok, 'kosucu');
    gelistirici = path.join(kok, 'gelistirici');
    git(kok, 'init', '-q', '--bare', '-b', 'master', 'uzak.git');
    git(kok, 'clone', '-q', 'uzak.git', 'gelistirici');
    git(gelistirici, 'checkout', '-qB', 'master');
    kimlik(gelistirici);
    for (const d of SURUM_DOSYALARI) yaz(gelistirici, d, 'sürüm 1.0.0\n');
    yaz(gelistirici, 'android/gradle.properties', 'temel\n');
    birlestir('a.txt', 'a', 'feat: a');
    git(kok, 'clone', '-q', '-b', 'master', 'uzak.git', 'kosucu');
  });
  afterEach(() => fs.rmSync(kok, { recursive: true, force: true }));

  test('araya giren değişiklik etiketin dışında kalır, sıradaki sürüme girer', () => {
    birlestir('b.txt', 'b', 'feat: b');
    const r = surumKes('1.0.1');
    expect({ kod: r.status, hata: r.status ? r.stderr : '' }).toEqual({ kod: 0, hata: '' });
    git(gelistirici, 'fetch', '-q', '--tags', 'origin');
    const etikette = git(gelistirici, 'ls-tree', '--name-only', 'v1.0.1');
    expect(etikette).toContain('a.txt');
    expect(etikette).not.toContain('b.txt');
    expect(git(gelistirici, 'show', 'v1.0.1:CHANGELOG.md')).toBe('sürüm 1.0.1');
    // Etiket dalın geçmişinde (yetim değil); dalın ucunda hem sürüm hem b var.
    git(gelistirici, 'merge-base', '--is-ancestor', 'v1.0.1', 'origin/master');
    expect(git(gelistirici, 'show', 'origin/master:package.json')).toBe('sürüm 1.0.1');
    expect(git(gelistirici, 'log', '--no-merges', '--format=%s', 'v1.0.1..origin/master')).toBe('feat: b');
    // CI'nin yerel ayarı commit'e girmez, çalışma ağacında kalır.
    expect(git(gelistirici, 'show', 'origin/master:android/gradle.properties')).toBe('temel');
    expect(fs.readFileSync(path.join(kosucu, 'android/gradle.properties'), 'utf8')).toContain('CI ayarı');
    expect(surumGerekliMi(true)).toBe('');
  });

  test('dal ilerlemediyse birleştirme commit’i oluşmaz ve etiketli uç yeniden sürümlenmez', () => {
    expect(surumGerekliMi(true)).toBe('');
    expect(surumKes('1.0.1').status).toBe(0);
    git(gelistirici, 'fetch', '-q', '--tags', 'origin');
    expect(git(gelistirici, 'rev-parse', 'v1.0.1^{commit}')).toBe(git(gelistirici, 'rev-parse', 'origin/master'));
    expect(surumGerekliMi(true)).toBe('atla=true');
    // Etiket var ama GitHub sürümü yok: önceki koşu yarıda kalmış, sessizce yeşil bitmez.
    expect(surumGerekliMi(false)).toBe('');
  });

  test('çakışmada dala da etikete de bir şey yazılmaz', () => {
    birlestir('CHANGELOG.md', 'elle değişti\n', 'docs: günlük');
    const once = git(gelistirici, 'rev-parse', 'HEAD');
    const r = surumKes('1.0.1');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('::error::');
    expect(git(gelistirici, 'ls-remote', 'origin', 'refs/heads/master')).toContain(once);
    expect(git(gelistirici, 'ls-remote', '--tags', 'origin')).toBe('');
  });
});

kabukta('iOS teslim kapısı', () => {
  const kapi = (durum: string) =>
    bash(adimBetigi('expo-build.yml', 'iOS teslim kapısı', { 'steps.ios_durum.outputs.durum': durum }), KOK).status;

  test.each([
    ['FINISHED', 0],
    ['IN_QUEUE', 0],
    ['IN_PROGRESS', 0],
    ['ERRORED', 1],
    ['ESLESMEDI', 1],
    ['', 1],
  ])('durum "%s" → çıkış %i', (durum, kod) => expect(kapi(durum)).toBe(kod));
});

describe('Play edit yarışı', () => {
  const silindi = new Error('commit basarisiz: 400 {"message":"This Edit has been deleted."}');

  test('silinen edit yeni edit ile yeniden denenir', async () => {
    const is = jest.fn().mockRejectedValueOnce(silindi).mockResolvedValueOnce('tamam');
    await expect(editSilinirseYenile(is, { bekleMs: 0 })).resolves.toBe('tamam');
    expect(is).toHaveBeenCalledTimes(2);
  });

  test('süresi dolan edit de yeniden denenir', async () => {
    const doldu = new Error('paket yuklenemedi: 400 {"message":"This edit has expired, please create a new Edit."}');
    const is = jest.fn().mockRejectedValueOnce(doldu).mockResolvedValueOnce('tamam');
    await expect(editSilinirseYenile(is, { bekleMs: 0 })).resolves.toBe('tamam');
  });

  test('sınırlı dener; başka hata yinelenmez', async () => {
    const hep = jest.fn().mockRejectedValue(silindi);
    await expect(editSilinirseYenile(hep, { bekleMs: 0 })).rejects.toThrow('deleted');
    expect(hep).toHaveBeenCalledTimes(3);
    const baska = jest.fn().mockRejectedValue(new Error('403 PERMISSION_DENIED'));
    await expect(editSilinirseYenile(baska, { bekleMs: 0 })).rejects.toThrow('403');
    expect(baska).toHaveBeenCalledTimes(1);
  });
});

describe('iş akışı ayarları', () => {
  test('Play paketi dalın ucundan değil sürüm etiketinden derlenir, etiketler tek sıradadır', () => {
    expect(isAkisi('android-build.yml')).toMatch(
      /workflow_id: 'expo-build\.yml',\n(?: *\/\/.*\n)* *ref: '\$\{\{ steps\.version\.outputs\.version_tag \}\}'/,
    );
    expect(isAkisi('expo-build.yml')).toContain("eas-build-${{ github.ref_type == 'tag' && 'master' || github.ref_name }}");
  });

  test('bekleyen EAS koşusu yenisi gelince iptal edilmez', () => {
    expect(isAkisi('expo-build.yml')).toMatch(/\n {2}cancel-in-progress: false\n(?: {2}#.*\n)* {2}queue: max\n/);
  });

  test('node_modules önbellek anahtarı yamaları da içerir', () => {
    const anahtarlar = fs
      .readdirSync(path.join(KOK, '.github/workflows'))
      .filter((d) => d.endsWith('.yml'))
      .flatMap((d) => isAkisi(d).match(/path: node_modules\n(?: *#.*\n)* *key: .*/g) ?? []);
    expect(anahtarlar.length).toBeGreaterThan(0);
    expect(anahtarlar.filter((a) => !a.includes("hashFiles('package-lock.json', 'patches/**')"))).toEqual([]);
  });
});

describe('mağaza betikleri', () => {
  test('sürüm adı tam eşleşir, aynı önekli yama sürümü sayılmaz', () => {
    for (const ad of ['0.23.2', '0.23.2 +TV 123', '0.23.2 (saat)']) expect(surumAdiEslesir(ad, '0.23.2')).toBe(true);
    for (const ad of ['0.23.20', '10.23.2', '1700000000', '', undefined]) expect(surumAdiEslesir(ad, '0.23.2')).toBe(false);
  });

  test('öteki dillerin notu başka sürüme aitse durur', () => {
    expect(() => notSurumunuDenetle(NOT_SURUMU)).not.toThrow();
    expect(() => notSurumunuDenetle('999.0.0')).toThrow(NOT_SURUMU);
    const appStore = fs.readFileSync(path.join(KOK, 'docs/app-store/surum-notlari.md'), 'utf8').split('\n## App Store')[1];
    expect(appStore).toContain(`#### ${NOT_SURUMU}\n`);
  });

  test('ekran görüntüsü klasörü mağazaya istek atılmadan denetlenir', () => {
    const bos = fs.mkdtempSync(path.join(os.tmpdir(), 'kare-'));
    const r = spawnSync('node', [path.join(KOK, 'scripts/app-store-ekran-goruntuleri.js'), bos, '--degistir'], {
      encoding: 'utf8',
      // Geçersiz anahtar: istek atılmaya kalkılsa imza adımı başka bir hatayla düşerdi.
      env: { ...process.env, ASC_KEY_ID: 'x', ASC_KEY_ISSUER_ID: 'x', ASC_API_KEY: 'x' },
    });
    fs.rmSync(bos, { recursive: true, force: true });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('icinde .png bulunamadi');
  });

  test('yarım görsel seti mağazadaki tam sete dokunmaz', () => {
    const yarim = fs.mkdtempSync(path.join(os.tmpdir(), 'kare-'));
    fs.writeFileSync(path.join(yarim, '02-sabah.png'), 'x');
    fs.writeFileSync(path.join(yarim, 'eksik.txt'), '01-muhafiz\n');
    const r = spawnSync('node', [path.join(KOK, 'scripts/app-store-ekran-goruntuleri.js'), yarim, '--degistir'], {
      encoding: 'utf8',
      env: { ...process.env, ASC_KEY_ID: 'x', ASC_KEY_ISSUER_ID: 'x', ASC_API_KEY: 'x' },
    });
    fs.rmSync(yarim, { recursive: true, force: true });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('seti degismedi');
  });
});

import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';

const oku = (yol: string) => readFileSync(join(__dirname, '../../android/app/src/main', yol), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const manifest = oku('AndroidManifest.xml');
const ajan = oku('java/com/furkanisikay/namazakisi/tasima/VeriTasimaAjani.kt');
const silinen = [...ajan.matchAll(/^\s+"([^"]+)",$/gm)].map((m) => m[1]);

/** Yeni telefona gelmesi istenen `@namaz_akisi/` anahtarları (kayıt, tercih, tek seferlik göç işareti). */
const TASINAN = [
  'bonus_puan', 'cemaat_ipucu_kullanildi', 'dun_kilmadim', 'gorulen_ozellikler', 'gunun_ayeti_icerik', 'gunun_ayeti_paylasim',
  'gunun_ayeti_siklik', 'hatirlatma_izi', 'ilk_kurulum_tamamlandi', 'kapatma_oncesi_secim', 'kaza_defteri_gocu', 'kaza_durumu',
  'kaza_oneri_kaydi', 'kaza_son_tarama', 'kaza_tempo_gecmis', 'kible_modu', 'kildim_izi', 'koc_onerileri', 'konum_ayarlari',
  'konum_takip_ayarlari', 'nafile_kilinan', 'namaz_gun_migrasyon_tamam', 'namaz_rehberi_tercihi',
  'ramazan_karti_goruldu', 'rekat_ayarlari', 'seferilik_kart_hafizasi', 'sehir_farki', 'seri_onarildi', 'tani_hatirlatma_acik',
].map((a) => `@namaz_akisi/${a}`);

it('kayıtlar yalnız telefondan telefona taşınır, buluta ve adb yedeğine çıkmaz', () => {
  expect(manifest).toContain('android:allowBackup="true"');
  expect(manifest).toContain('android:fullBackupOnly="true"');
  expect(manifest).toContain('android:backupAgent=".tasima.VeriTasimaAjani"');
  expect(manifest).toContain('android:dataExtractionRules="@xml/veri_tasima_kurallari"');
  expect(manifest).toContain('android:fullBackupContent="@xml/eski_yedek_kurallari"');

  const kurallar = oku('res/xml/veri_tasima_kurallari.xml');
  const bolum = (ad: string) => kurallar.match(new RegExp(`<${ad}[\\s\\S]*?</${ad}>`))?.[0] ?? '';
  const alanlar = ['root', 'file', 'database', 'sharedpref', 'external', 'device_root', 'device_file', 'device_database', 'device_sharedpref'];
  const eski = oku('res/xml/eski_yedek_kurallari.xml');
  for (const kapali of [bolum('cloud-backup'), bolum('cross-platform-transfer'), eski]) {
    expect(kapali).not.toContain('<include');
    for (const alan of alanlar) expect(kapali).toContain(`<exclude domain="${alan}" path="."/>`);
  }
  expect(bolum('device-transfer').match(/<include[^>]*>/g)).toEqual(['<include domain="database" path="RKStorage"/>']);
  expect(oku('res/xml-v28/eski_yedek_kurallari.xml').match(/<include[^>]*>/g)).toEqual([
    '<include domain="database" path="RKStorage" requireFlags="deviceToDeviceTransfer"/>',
  ]);
});

// `src/web` Android paketine girmez, anahtarları taşınmaz.
it('her anahtar için karar verilmiştir: taşınır ya da varışta silinir', () => {
  const kaynak = execSync("grep -rhoE --include=*.ts --include=*.tsx --exclude-dir=__tests__ --exclude-dir=web \"@namaz_akisi/[a-z_]+\" src App.tsx", {
    cwd: join(__dirname, '../..'),
    encoding: 'utf8',
  });
  const anahtarlar = [...new Set(kaynak.trim().split('\n'))].sort();
  expect(anahtarlar).toEqual([...TASINAN, ...silinen.filter((a) => a.startsWith('@namaz_akisi/'))].sort());
});

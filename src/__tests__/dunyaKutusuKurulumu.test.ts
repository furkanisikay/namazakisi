import * as fs from 'fs';
import * as path from 'path';

/**
 * Ana ekrana eklenen her kutu iki yerde kayıtlıdır: manifest ve `WidgetGuncelleyici.SAGLAYICILAR`.
 * Listeye girmeyen kutu eklenir ama hiç çizilmez; düzeni olmayan kutu seçicide görünmez.
 */
const KOK = path.join(__dirname, '../../android/app/src/main');
const oku = (y: string) => fs.readFileSync(path.join(KOK, y), 'utf8');
const manifest = oku('AndroidManifest.xml');
const kutular = [...manifest.matchAll(/<receiver[^>]*android:name="\.widget\.(\w+)"[^>]*[^/>]>(?:(?!<\/receiver>)[\s\S])*?android:resource="@xml\/(widget_\w+_bilgisi)"/g)];

it('manifestteki her namaz kutusu çizim listesinde ve düzeni diskte', () => {
  const liste = oku('java/com/furkanisikay/namazakisi/widget/WidgetGuncelleyici.kt').match(/SAGLAYICILAR = listOf\(([\s\S]*?)\n {4}\)/)![1];
  const adlar = kutular.map((k) => k[1]);
  expect(adlar).toEqual(expect.arrayContaining(['NamazWidget', 'DunyaSeritWidget', 'DunyaKucukWidget', 'DunyaGenisWidget', 'DunyaBuyukWidget']));
  expect(adlar.filter((a) => !liste.includes(`${a}::class.java`))).toEqual([]);
  for (const [, , bilgi] of kutular) {
    const duzen = oku(`res/xml/${bilgi}.xml`).match(/initialLayout="@layout\/(\w+)"/)![1];
    expect(fs.existsSync(path.join(KOK, `res/layout/${duzen}.xml`))).toBe(true);
  }
});

it('ayet ailesinin üç kutusu manifestte, çizim listesinde ve iPhone paketinde', () => {
  const liste = oku('java/com/furkanisikay/namazakisi/widget/GununAyetiGuncelleyici.kt').match(/SAGLAYICILAR = mapOf\(([\s\S]*?)\n {4}\)/)![1];
  const paket = fs.readFileSync(path.join(KOK, '../../../../targets/widget/NamazWidgetPaketi.swift'), 'utf8');
  for (const ad of ['GununAyetiWidget', 'GununBilgisiWidget', 'AyetVeBilgiWidget']) {
    const bilgi = manifest.match(new RegExp(`"\\.widget\\.${ad}"[\\s\\S]*?@xml/(\\w+)`))![1];
    expect(fs.existsSync(path.join(KOK, `res/layout/${oku(`res/xml/${bilgi}.xml`).match(/initialLayout="@layout\/(\w+)"/)![1]}.xml`))).toBe(true);
    expect(liste).toContain(`${ad}::class.java`);
    expect(paket).toContain(`${ad}()`);
  }
});

it('dünya resmi 16 WebP dilimidir', () => {
  const ham = fs.readFileSync(path.join(KOK, 'res/raw/dunya_karolari.bin'));
  let bas = 64;
  for (let i = 0; i < 16; i++) {
    expect(ham.toString('latin1', bas, bas + 4)).toBe('RIFF');
    bas += ham.readUInt32BE(i * 4);
  }
  expect(bas).toBe(ham.length);
});

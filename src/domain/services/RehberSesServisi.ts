/**
 * Namaz rehberinde okunanların sesi. Âyetler hafız kaydından çalar: ilk dinleyişte telefona iner,
 * sonra internetsiz çalışır. Duaların yapay sesi uygulamanın içindedir. Cihazın anlatım sesi ayrı servistedir (`RehberAnlatimServisi`).
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { icerikSesKipiniKur } from '../../core/feedback/sesKipi';
import { ayetKaydi } from '../../core/rehber/kayitAdresi';
import { Logger } from '../../core/utils/Logger';
import { DUA_SESLERI } from '../../data/local/rehberDuaSesleri';

/** Çalmaya bu sürede başlamayan kayıt bozuk sayılır. */
const BASLAMA_SINIRI_MS = 6000;
/** Takılan indirme bırakılır; yoksa o âyet uygulama kapanana dek hiç okunmazdı. */
const INDIRME_SINIRI_MS = 15000;

let calar: AudioPlayer | null = null;
let bitir: ((sonuc: KayitSonucu) => void) | null = null;
let sira = 0;
/** `durdu`: kişi değil sistem durdurdu (kulaklık çıktı, telefon çaldı); rehber de durur, hoparlörden sürdürmez. */
export type KayitSonucu = 'bitti' | 'sustu' | 'durdu' | 'hata';
const inenler = new Map<number, Promise<string>>();

/** Kaydın telefondaki adresi; yoksa indirir. Aynı kayıt için tek indirme sürer. */
function kayitDosyasi(ayet: string): Promise<string> {
  const kayit = ayetKaydi(ayet);
  if (!kayit) return Promise.reject(new Error(`kayıt yok: ${ayet}`)); // dil-haric: günlük kaydı
  let is = inenler.get(kayit.no);
  if (!is) {
    is = (async () => {
      const klasor = new Directory(Paths.cache, 'rehber-ses');
      klasor.create({ idempotent: true, intermediates: true });
      const dosya = new File(klasor, `${kayit.no}.mp3`);
      if (!dosya.exists) {
        // yarım inen kayıt tam sanılmasın: önce geçici ada iner
        const gecici = new File(klasor, `${kayit.no}.tmp`);
        const kes = new AbortController();
        const sure = setTimeout(() => kes.abort(), INDIRME_SINIRI_MS);
        await File.downloadFileAsync(kayit.adres, gecici, { idempotent: true, signal: kes.signal }).finally(() => clearTimeout(sure));
        await gecici.move(dosya);
      }
      return dosya.uri;
    })().finally(() => inenler.delete(kayit.no));
    inenler.set(kayit.no, is);
  }
  return is;
}

/** Sıradaki kayıtları önceden indirir; indirilemeyen, sırası gelince yeniden denenir. */
export const rehberKaydiHazirla = async (ayetler: string[]): Promise<void> => {
  for (const ayet of ayetler) await kayitDosyasi(ayet).catch(() => undefined);
};

export function rehberKaydiSus(): void {
  sira++;
  bitir?.('sustu');
}

/** Âyeti ("112:1") ya da duayı ("ruku-1") çalar; bitince, susturulunca ya da çalınamayınca çözülür. `duyuldu`: ses gerçekten başladı (rehberde hareket o an başlar). */
export async function rehberKaydiCal(ses: string, duyuldu?: () => void): Promise<KayitSonucu> {
  rehberKaydiSus();
  const no = sira;
  let suruyor = true;
  try {
    const kaynak = DUA_SESLERI[ses] ?? { uri: await kayitDosyasi(ses) };
    if (no !== sira) return 'sustu';
    await icerikSesKipiniKur(() => suruyor);
    if (no !== sira) return 'sustu';
    const kesit = ayetKaydi(ses);
    let bas = kesit?.bas;
    let basladi = false;
    const c = (calar = createAudioPlayer(kaynak));
    return await new Promise((coz) => {
      let sure = setTimeout(() => bitir?.('hata'), BASLAMA_SINIRI_MS);
      bitir = (sonuc) => {
        bitir = null;
        clearTimeout(sure);
        c.remove();
        if (calar === c) calar = null;
        coz(sonuc);
      };
      c.addListener('playbackStatusUpdate', (d) => {
        if (calar !== c) return;
        if (d.error) return bitir?.('hata');
        if (bas && d.isLoaded) {
          const saniye = bas;
          bas = 0;
          return void c.seekTo(saniye).then(() => calar === c && c.play(), () => bitir?.('hata'));
        }
        if (d.didJustFinish) return bitir?.('bitti');
        if (d.playing) {
          // başladı: artık yalnız kaydın kendi süresi (ya da kesitin sonu) beklenir
          if (!basladi) duyuldu?.();
          basladi = true;
          clearTimeout(sure);
          const kalan = kesit?.son ? kesit.son - d.currentTime : Math.max(d.duration - d.currentTime, 0) + 3;
          sure = setTimeout(() => bitir?.('bitti'), Math.max(kalan, 0) * 1000);
        } else if (basladi && !d.isBuffering && d.currentTime < d.duration - 0.3) bitir?.('durdu');
      });
      if (!bas) c.play();
    });
  } catch (e) {
    Logger.warn('RehberSes', 'Kayıt çalınamadı', e);
    return no === sira ? 'hata' : 'sustu';
  } finally {
    suruyor = false;
  }
}

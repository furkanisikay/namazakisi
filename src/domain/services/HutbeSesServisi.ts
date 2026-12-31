/**
 * Hutbenin kendi sesi (Diyanet, 9-11 MB): yalnız kişi isteyince iner, sonra internetsiz çalar. Telefonda
 * tek hutbenin sesi durur; yenisi inince eskisi silinir.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { Logger } from '../../core/utils/Logger';

const INDIRME_SINIRI_MS = 120_000;

let calar: AudioPlayer | null = null;
/** Çalan ya da duraklayan kaydın adı. */
let calanAd: string | null = null;
let sira = 0;
/** Son çalmanın `sustu`'su: sesi başka bir sayfa bırakınca da düğme eski hâline döner. */
let sustuBildir: (() => void) | null = null;

/** Ses telefonda mı (internetsiz çalar mı)? */
export function hutbeSesiHazirMi(ad: string): boolean {
  return new File(Paths.cache, 'hutbe-ses', `${ad}.mp3`).exists;
}

async function sesDosyasi(ad: string, adres: string): Promise<string> {
  const klasor = new Directory(Paths.cache, 'hutbe-ses');
  klasor.create({ idempotent: true, intermediates: true });
  const dosya = new File(klasor, `${ad}.mp3`);
  if (dosya.exists) return dosya.uri;
  // Yarım inen kayıt tam sanılmasın: önce geçici ada iner.
  const gecici = new File(klasor, `${ad}.tmp`);
  const kes = new AbortController();
  const sure = setTimeout(() => kes.abort(), INDIRME_SINIRI_MS);
  await File.downloadFileAsync(adres, gecici, { idempotent: true, signal: kes.signal }).finally(() => clearTimeout(sure));
  for (const eski of klasor.list()) if (eski.uri !== gecici.uri) eski.delete();
  await gecici.move(dosya);
  return dosya.uri;
}

/** Sayfadan çıkınca: süren indirmenin sonucu da çalınmaz. */
export function hutbeSesiniBirak(): void {
  sira++;
  calar?.remove();
  calar = null;
  const bildir = sustuBildir;
  sustuBildir = null;
  bildir?.();
}

/** Kaldığı yer durur; `hutbeSesiniCal` oradan sürdürür. */
export function hutbeSesiniDuraklat(): void {
  calar?.pause();
}

/**
 * Sesi çalar; indirilemez ya da çalınamazsa `false`, inerken vazgeçildiyse `null`.
 * `sustu`: kayıt bitti, duraklatıldı, bırakıldı ya da sistem durdurdu.
 */
export async function hutbeSesiniCal(ad: string, adres: string, sustu: () => void): Promise<boolean | null> {
  if (calar && calanAd === ad) {
    calar.play();
    return true;
  }
  hutbeSesiniBirak();
  const no = sira;
  sustuBildir = sustu;
  try {
    const uri = await sesDosyasi(ad, adres);
    if (no !== sira) return null;
    await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => undefined);
    if (no !== sira) return null;
    const c = (calar = createAudioPlayer({ uri }));
    calanAd = ad;
    let caliyor = false;
    c.addListener('playbackStatusUpdate', (d) => {
      if (calar !== c) return;
      if (d.error || d.didJustFinish) {
        hutbeSesiniBirak();
      } else if (caliyor && !d.playing && !d.isBuffering) {
        caliyor = false;
        sustu();
      } else if (d.playing) caliyor = true;
    });
    c.play();
    return true;
  } catch (e) {
    Logger.warn('HutbeSes', 'Hutbe sesi çalınamadı', e);
    return no === sira ? false : null;
  }
}

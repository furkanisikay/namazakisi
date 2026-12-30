/**
 * Ses kipi: expo-audio'nun kipi UYGULAMA GENELİDİR, bu yüzden iki tür ses onu burada paylaşır.
 *  - İçerik sesi (Dinle, rehber, sesli okuma): kişi kendisi açtı, sessiz kipte de duyulur.
 *  - Arayüz sesi (dokunma, kutlama, hata): sessiz kipe uyar, başka uygulamanın sesini kesmez.
 * Kipi çalmadan hemen önce her ses kendisi kurar; içerik sesi sürerken arayüz sesi kipe dokunmaz.
 */
import { Platform } from 'react-native';
import { setAudioModeAsync, type InterruptionMode } from 'expo-audio';
import { Logger } from '../utils/Logger';

let icerikSuruyorMu: () => boolean = () => false;
let arayuzKipinde = false;

/** Kipi native taraf kendisi kuruyorsa (rehber anlatımı) yalnız arayüz sesini bekletir. */
export function icerikSesiniKoru(suruyorMu: () => boolean): void {
  icerikSuruyorMu = suruyorMu;
  arayuzKipinde = false;
}

/** İçerik sesinden hemen önce. `suruyorMu`: ses hazırlanırken de `true` dönmeli. Fırlatmaz. */
export async function icerikSesKipiniKur(suruyorMu: () => boolean): Promise<void> {
  icerikSesiniKoru(suruyorMu);
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      // Android verilmeyen alanı önceki kipte bırakır, bu yüzden açıkça yazılır.
      interruptionMode: Platform.select<InterruptionMode>({ android: 'doNotMix', default: 'mixWithOthers' }),
    });
  } catch (hata) {
    Logger.debug('SesKipi', 'Icerik ses kipi kurulamadi:', hata);
  }
}

/** Arayüz sesinden hemen önce; `false` dönerse ses çalınmaz (içerik sesi sürüyor ya da kip kurulamadı). */
export async function arayuzSesKipiniKur(): Promise<boolean> {
  if (icerikSuruyorMu()) return false;
  if (arayuzKipinde) return true;
  arayuzKipinde = true;
  try {
    await setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' });
  } catch (hata) {
    arayuzKipinde = false;
    Logger.debug('SesKipi', 'Arayuz ses kipi kurulamadi:', hata);
  }
  // Beklerken içerik sesi başlamış olabilir.
  return arayuzKipinde && !icerikSuruyorMu();
}

/** Konuşmanın bitişini bildirmeyen cihaz sesi (iPhone "Dinle") için yaklaşık süre. */
export function konusmaSuruyorMu(metin: string): () => boolean {
  const bitis = Date.now() + 2000 + metin.length * 120;
  return () => Date.now() < bitis;
}

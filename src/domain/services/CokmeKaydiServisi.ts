/**
 * Uygulamanın kendi kapanmalarını TELEFONDA yakalar; hiçbir şeyi kendiliğinden göndermez.
 *
 *  - `cokmeYakalayiciyiKur`: yakalanmamış JS hatasını süreç ölmeden dosyaya yazar (`index.ts`).
 *  - `cokmeleriTopla`: sonraki açılışta JS dosyasını ve sistemin kaydını (Android çıkış nedeni,
 *    iOS MetricKit) deftere geçirir, kişiye sorulacak olanı döndürür.
 */
import { AppState, Platform } from 'react-native';
import { DEPOLAMA_ANAHTARLARI, UYGULAMA } from '../../core/constants/UygulamaSabitleri';
import { BOS_DEFTER, cokmeCoz, deftereIsle, olaylariBirlestir, YIGIN_SINIRI, type CokmeDefteri, type CokmeKaydi } from '../../core/tani/cokme';
import { Logger } from '../../core/utils/Logger';
import { Depolama } from '../../data/local/Depolama';
import { hamCokmeleriAl } from '../../../modules/expo-sistem-durumu/src';

type HataIsleyicisi = (hata: unknown, olumcul?: boolean) => void;
interface HataAraclari {
  getGlobalHandler(): HataIsleyicisi;
  setGlobalHandler(isleyici: HataIsleyicisi): void;
}

/** Dosya modülü yalnız gerektiğinde yüklenir: arka plan uyanışı hafif kalsın. */
function cokmeDosyasi() {
  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  return new File(Paths.document, 'son-kapanma.json');
}

let kuruldu = false;

export function cokmeYakalayiciyiKur(): void {
  const araclar = (globalThis as { ErrorUtils?: HataAraclari }).ErrorUtils;
  if (kuruldu || !araclar) return;
  kuruldu = true;
  const onceki = araclar.getGlobalHandler();
  araclar.setGlobalHandler((hata, olumcul) => {
    try {
      const e = hata instanceof Error ? hata : new Error(String(hata));
      if (olumcul) {
        const kayit: CokmeKaydi = {
          tur: 'kapanma',
          zaman: Date.now(),
          mesaj: `${e.name}: ${e.message}`,
          yigin: (e.stack ?? '').slice(0, YIGIN_SINIRI),
          onPlanda: AppState.currentState === 'active',
          surum: UYGULAMA.VERSIYON,
        };
        // Süreç birazdan ölür: AsyncStorage yetişmez, dosya SENKRON yazılır.
        cokmeDosyasi().writeSync(JSON.stringify(kayit));
      } else {
        Logger.error('GenelHata', e.message, e);
      }
    } catch {
      // Kayıt tutulamadıysa hata yine sistemin yolunu izler.
    }
    onceki(hata, olumcul);
  });
}

function jsKaydiniAl(): CokmeKaydi | null {
  try {
    const dosya = cokmeDosyasi();
    if (!dosya.exists) return null;
    const metin = dosya.textSync();
    dosya.delete();
    return cokmeCoz(JSON.parse(metin));
  } catch {
    return null;
  }
}

async function defteriOku(): Promise<CokmeDefteri> {
  return { ...BOS_DEFTER, ...(await Depolama.oku<CokmeDefteri>(DEPOLAMA_ANAHTARLARI.COKME_DEFTERI)) };
}

/** Yeni kapanmaları deftere geçirir; kişiye sorulacak bir tane varsa döndürür. ASLA fırlatmaz. */
export async function cokmeleriTopla(sorulabilir: boolean, simdi: Date = new Date()): Promise<CokmeKaydi | null> {
  try {
    const sistem = (await hamCokmeleriAl()).map(cokmeCoz).filter((k): k is CokmeKaydi => k !== null);
    const js = jsKaydiniAl();
    // iOS tanısı kapanmanın anını değil, tanı aralığını taşır: JS kaydı varsa aynı olay sayılır.
    const yeniler = olaylariBirlestir(js, js && Platform.OS === 'ios' ? [] : sistem);
    if (yeniler.length === 0) return null;
    const sonuc = deftereIsle(await defteriOku(), yeniler, simdi, sorulabilir);
    await Depolama.yaz(DEPOLAMA_ANAHTARLARI.COKME_DEFTERI, sonuc.defter);
    return sonuc.sorulacak;
  } catch (hata) {
    Logger.error('CokmeKaydiServisi', 'Kapanma kaydi okunamadi', hata);
    return null;
  }
}

export async function cokmeKayitlari(): Promise<CokmeKaydi[]> {
  try {
    return (await defteriOku()).kayitlar;
  } catch {
    return [];
  }
}

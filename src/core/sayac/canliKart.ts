/**
 * Öne çıkarılmış canlı sayacın (Android Now Bar / durum çubuğu) kart metni — sahip kararı
 * 2026-12-17: büyük başlık kalan süre ("19 dakika kaldı"), altında bitiş saati
 * ("İkindi vakti 17:47'de çıkıyor"), sağda öğenin simgesi.
 *
 * Başlıktaki `{kalan}`'ı native taraf HER DAKİKA doldurur (JS o an çalışmıyor olabilir);
 * gövde sabittir (bitiş saati değişmez). SAF: saat dilimi cihazınki, `kod` enjekte edilebilir.
 */
import { aktifDil, bicim, metin } from '../dil/aktifDil';
import type { DilKodu } from '../dil/diller';
import { turkceSaatBulunmaEki } from '../utils/turkceSayiEki';
import { VAKIT_ADLARI } from '../utils/muhafizMetinYardimcisi';
import { NOW_BAR_OGE_BILGILERI, type NowBarOgesi } from './nowBar';

/** Native köprüye giden kart (`CanliGuncellemeKurallari.Kart` ile yapısal uyumlu). */
export interface CanliKart {
  baslik: string;
  metin: string;
  /** Öğe adı; native simgeyi buna göre seçer (`CanliGuncelleme.buyukSimge`). */
  simge: NowBarOgesi;
}

/** "17:47" (Türkçede "17:47'de"): kartta saat cümlenin içinde okunur. */
export function kartSaati(ms: number, kod: DilKodu = aktifDil()): string {
  const t = new Date(ms);
  const s = t.getHours();
  const d = t.getMinutes();
  const metinSaat = `${String(s).padStart(2, '0')}:${String(d).padStart(2, '0')}`;
  return kod === 'tr' ? `${metinSaat}'${turkceSaatBulunmaEki(s, d)}` : metinSaat;
}

export function canliKarti(oge: NowBarOgesi, hedefMs: number, kod: DilKodu = aktifDil()): CanliKart {
  const k = metin().sayac.kart;
  const saat = kartSaati(hedefMs, kod);
  let govde: string;
  switch (oge) {
    case 'iftar':
      // "İftar vakti …": akşam vaktinin sayacı sanılmasın (Kıldım yok).
      govde = bicim(k.giris, { ad: NOW_BAR_OGE_BILGILERI.iftar.ad, saat });
      break;
    case 'cuma':
      govde = bicim(k.giris, { ad: VAKIT_ADLARI.ogle, saat });
      break;
    case 'sahur':
      govde = bicim(k.sahur, { saat });
      break;
    case 'seri':
      govde = bicim(k.seri, { saat });
      break;
    default:
      govde = bicim(k.cikis, { ad: NOW_BAR_OGE_BILGILERI[oge].ad, saat });
  }
  return { baslik: k.kalan, metin: govde, simge: oge };
}

/**
 * Bildirim kartının iPhone karşılığı: büyük satır başlık, vakit/konu alt başlık, sağda (basılı
 * tutunca tam genişlikte) vaktin resmi. "Kıldım" düğmesini SİSTEM çizer: saat ve bağlı cihazlar
 * aynı başlığı ve düğmeyi alır. Açılınca Android'deki kartı uzantı çizer
 * (`targets/bildirim/BildirimKarti.swift`): yalnız başlığı, alt başlığı, gövdeyi, ekin adını
 * ("ikindi@62" = sahne ve vaktin geçen yüzdesi) ve kategoriyi okur.
 */
import type { NotificationContentInput } from 'expo-notifications';
import { Image } from 'react-native';

import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import { iosGovdesi, kartResmi, type BildirimKarti } from '../../core/bildirim/bildirimKarti';
import { Logger } from '../../core/utils/Logger';
import { BILDIRIM_RESIMLERI } from '../../data/bildirimResimleri';

type Gorunus = Pick<NotificationContentInput, 'title' | 'subtitle' | 'body' | 'attachments' | 'categoryIdentifier'>;

let sira = 0;

/**
 * Paketteki resmin önbelleğe alınmış kopyası: iOS eki verilen yerden kendi deposuna TAŞIR, bu yüzden
 * her bildirime ayrı kopya gider. Geliştirme sunucusundan gelen (http) resim eklenemez.
 */
function resimAdresi(kart: BildirimKarti): string | null {
  const resim = BILDIRIM_RESIMLERI[kartResmi(kart)];
  const uri = resim ? Image.resolveAssetSource(resim)?.uri : undefined;
  if (!uri?.startsWith('file://')) return null;
  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  const kopya = new File(Paths.cache, `bildirim-${Date.now()}-${sira++}.jpg`);
  new File(uri).copySync(kopya);
  return kopya.uri;
}

/** Çağıran kendi kategorisini sonucu yaydıktan SONRA yazar. Kart üretilemezse bildirim düz hâliyle gider: hatırlatma resim yüzünden kaybolmaz. */
export function iosGorunusu(baslik: string, govde: string, kartUret: () => BildirimKarti): Gorunus {
  const duz = { title: baslik, body: govde };
  let gorunus: Gorunus = duz;
  try {
    const kart = kartUret();
    gorunus = {
      title: kart.buyuk,
      ...(kart.ust !== kart.buyuk && { subtitle: kart.ust }),
      body: iosGovdesi(kart, govde),
    };
    const url = resimAdresi(kart);
    if (!url) return gorunus;
    const gecen = kart.ilerleme === undefined ? '' : `@${Math.round(kart.ilerleme * 100)}`;
    return {
      ...gorunus,
      categoryIdentifier: BILDIRIM_SABITLERI.KATEGORI.RESIMLI,
      attachments: [{ identifier: `${kartResmi(kart)}${gecen}`, url, type: null }],
    };
  } catch (error) {
    Logger.warn('IosBildirimGorunusu', 'Resimli bildirim uretilemedi', error);
    return gorunus;
  }
}

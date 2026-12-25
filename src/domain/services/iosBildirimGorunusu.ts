/**
 * Bildirim kartının iPhone karşılığı: büyük satır başlık, vakit/konu alt başlık, sağda (basılı
 * tutunca tam genişlikte) vaktin resmi. Yazıyı ve "Kıldım" düğmesini SİSTEM çizer: resim yazı
 * taşımaz, saat ve bağlı cihazlar aynı başlığı ve düğmeyi alır.
 */
import type { NotificationContentInput } from 'expo-notifications';
import { Image } from 'react-native';

import { kartResmi, type BildirimKarti } from '../../core/bildirim/bildirimKarti';
import { Logger } from '../../core/utils/Logger';
import { BILDIRIM_RESIMLERI } from '../../data/bildirimResimleri';

type Gorunus = Pick<NotificationContentInput, 'title' | 'subtitle' | 'body' | 'attachments'>;

/** Paket içindeki resmin dosya adresi; geliştirme sunucusundan gelen (http) resim eklenemez. */
function resimAdresi(kart: BildirimKarti): string | null {
  const resim = BILDIRIM_RESIMLERI[kartResmi(kart)];
  const uri = resim ? Image.resolveAssetSource(resim)?.uri : undefined;
  return uri?.startsWith('file://') ? uri : null;
}

/** Kart üretilemezse bildirim düz hâliyle gider: hatırlatma resim yüzünden kaybolmaz. */
export function iosGorunusu(baslik: string, govde: string, kartUret: () => BildirimKarti): Gorunus {
  const duz = { title: baslik, body: govde };
  let gorunus: Gorunus = duz;
  try {
    const kart = kartUret();
    gorunus = {
      title: kart.buyuk,
      ...(kart.ust !== kart.buyuk && { subtitle: kart.ust }),
      body: kart.cumle ? [kart.cumle, kart.kunye].filter(Boolean).join('\n') : govde,
    };
    const url = resimAdresi(kart);
    return url ? { ...gorunus, attachments: [{ identifier: 'resim', url, type: null }] } : gorunus;
  } catch (error) {
    Logger.warn('IosBildirimGorunusu', 'Resimli bildirim uretilemedi', error);
    return gorunus;
  }
}

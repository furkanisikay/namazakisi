import { Image } from 'react-native';

import { tumBildirimler } from '../../../core/bildirim/__tests__/tumBildirimler';
import { kartResmi, type BildirimKarti } from '../../../core/bildirim/bildirimKarti';
import { BILDIRIM_RESIMLERI } from '../../../data/bildirimResimleri';
import { iosGorunusu } from '../iosBildirimGorunusu';

const KART: BildirimKarti = { ust: 'İkindi', buyuk: '19 dakika kaldı', cumle: 'Bırak elindekini.', gok: 'ikindi' };

describe('iPhone bildirim görünüşü', () => {
  let adres: jest.SpyInstance;
  beforeEach(() => {
    adres = jest.spyOn(Image, 'resolveAssetSource').mockReturnValue({ uri: 'file:///app/ikindi.jpg', width: 1, height: 1, scale: 1 });
  });
  afterEach(() => adres.mockRestore());

  it('büyük satır başlık, vakit alt başlık olur ve resim eklenir', () => {
    expect(iosGorunusu('eski başlık', 'eski gövde', () => KART)).toEqual({
      title: '19 dakika kaldı',
      subtitle: 'İkindi',
      body: 'Bırak elindekini.',
      attachments: [{ identifier: 'resim', url: 'file:///app/ikindi.jpg', type: null }],
    });
  });

  it('kart cümle taşımıyorsa bildirimin kendi gövdesi kalır, künye alta yazılır', () => {
    expect(iosGorunusu('b', 'gövde', () => ({ ...KART, cumle: undefined })).body).toBe('gövde');
    expect(iosGorunusu('b', 'gövde', () => ({ ...KART, kunye: 'Nisâ 103' })).body).toBe('Bırak elindekini.\nNisâ 103');
  });

  it('kart üretilemezse düz bildirim gider, resim çözülemezse yazı kalır', () => {
    expect(iosGorunusu('b', 'g', () => { throw new Error('x'); })).toEqual({ title: 'b', body: 'g' });
    adres.mockImplementation(() => { throw new Error('x'); });
    expect(iosGorunusu('b', 'g', () => KART)).toEqual({ title: '19 dakika kaldı', subtitle: 'İkindi', body: 'Bırak elindekini.' });
  });

  it('geliştirme sunucusunun http resmi eklenmez', () => {
    adres.mockReturnValue({ uri: 'http://localhost:8081/a.jpg', width: 1, height: 1, scale: 1 });
    expect(iosGorunusu('b', 'g', () => KART).attachments).toBeUndefined();
  });

  it('her bildirim türünün resmi vardır ve başlıkları boş değildir', () => {
    const resimsiz = tumBildirimler().filter((b) => !BILDIRIM_RESIMLERI[kartResmi(b.kart)]).map((b) => `${b.ad} ${kartResmi(b.kart)}`);
    expect(resimsiz).toEqual([]);
    for (const b of tumBildirimler()) {
      const g = iosGorunusu(b.baslik, b.govde, () => b.kart);
      expect(g.title && g.body).toBeTruthy();
    }
  });
});

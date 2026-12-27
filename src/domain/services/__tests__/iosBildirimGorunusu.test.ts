import { Image } from 'react-native';

const mockKopyala = jest.fn();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///onbellek' },
  File: class {
    uri: string;
    constructor(...p: string[]) { this.uri = p.join('/'); }
    copySync = (hedef: { uri: string }) => mockKopyala(this.uri, hedef.uri);
  },
}));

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
    expect(iosGorunusu('eski başlık', 'eski gövde', () => ({ ...KART, ilerleme: 0.4 }))).toEqual({
      title: '19 dakika kaldı',
      subtitle: 'İkindi',
      body: 'Bırak elindekini.',
      categoryIdentifier: 'resimli_category',
      attachments: [{ identifier: 'ikindi@40', url: expect.stringMatching(/^file:\/\/\/onbellek\/bildirim-.*\.jpg$/), type: null }],
    });
    expect(mockKopyala).toHaveBeenCalledWith('file:///app/ikindi.jpg', expect.stringContaining('/onbellek/'));
  });

  it('kart cümle taşımıyorsa bildirimin kendi gövdesi kalır, künye alta yazılır', () => {
    expect(iosGorunusu('b', 'gövde', () => ({ ...KART, cumle: undefined })).body).toBe('gövde');
    expect(iosGorunusu('b', 'gövde', () => ({ ...KART, kunye: 'Nisâ 103' })).body).toBe('Bırak elindekini.\nNisâ 103');
  });

  it('kaynak eser adına iner, ek paragraf düşer, meal künyesi olduğu gibi kalır', () => {
    const govde = (g: string) => iosGorunusu('b', g, () => ({ ...KART, cumle: undefined })).body;
    expect(govde("İkindiyi kaçıran.\n— Buhârî, Mevâkîtü's-salât 14; Müslim, Mesâcid 200")).toBe('İkindiyi kaçıran.\n— Buhârî');
    expect(govde('Devam edin.\n- Bakara Suresi, 238. Ayet')).toBe('Devam edin.\n- Bakara Suresi, 238. Ayet');
    expect(govde('Kıldıysan işaretle.\n\n«Amellerin…» (Buhârî)')).toBe('Kıldıysan işaretle.');
    expect(govde('X\n— Quran 62:9 · Noor, QuranEnc 1.1.2')).toBe('X\n— Quran 62:9 · Noor, QuranEnc 1.1.2');
    expect(govde('Yatsıyı kıl.\nBugün 2/5.')).toBe('Yatsıyı kıl.\nBugün 2/5.');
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

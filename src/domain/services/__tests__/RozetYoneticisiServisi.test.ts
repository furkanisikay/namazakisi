import { bosKullaniciRozetleriOlustur, bosSeviyeDurumuOlustur, tamGuncellemeyiYap } from '../RozetYoneticisiServisi';
import { bosSeriDurumuOlustur } from '../SeriHesaplayiciServisi';

const guncelle = (mevcutSeri: number, enUzunSeri: number) =>
  tamGuncellemeyiYap(
    { ...bosSeriDurumuOlustur(), mevcutSeri, enUzunSeri },
    bosKullaniciRozetleriOlustur(), bosSeviyeDurumuOlustur(), 0, 0, 0, 0, false
  );

describe('tamGuncellemeyiYap — seri rozetleri', () => {
  it('rekora göre verilir; güncel seriyle kazanılmayan rozet kutlama açmaz', () => {
    const gecmisRekor = guncelle(3, 45);
    expect(gecmisRekor.kazanilanRozetler.length).toBeGreaterThanOrEqual(2);
    expect(gecmisRekor.kutlamalar.filter((k) => k.tip === 'rozet_kazanildi')).toEqual([]);
    expect(guncelle(45, 45).kutlamalar.filter((k) => k.tip === 'rozet_kazanildi').length).toBe(
      gecmisRekor.kazanilanRozetler.length
    );
  });
});

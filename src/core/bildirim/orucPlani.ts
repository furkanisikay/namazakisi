/**
 * Sahur hatırlatma PLANI — SAF (issue #426). `OrucHatirlatmaServisi` ve bildirim defteri AYNI
 * listeyi kullanır; yeni eleme/kesme kuralı BURAYA eklenir, servise değil.
 *
 * Cuma deseni: her oruç gününün penceresi (imsak GİRİŞİNE kadar) `vakitUyariPlaniOlustur`'a
 * verilir; eşik, sıklık, plan bütçesi, kanallar ve gerçek alarm anı muhafızla aynı motordan.
 * Yön SABİT: ölçü daima imsağa kalan süredir.
 *
 * KİMLİK: günün ilk tetiği `oruc_sahur_<ISO>`, diğerleri `_<kalanDk>` ekiyle (bir dakikada tek tetik).
 */
import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../vakit/aktifHesap';
import type { SeviyeAyari } from '../muhafiz/matrisTipleri';
import { vakitUyariPlaniOlustur, type UyariPlani } from '../muhafiz/motorAdaptoru';
import { gunEkle, ISOTarihiDateNesnesiNeCevir, tarihiISOFormatinaCevir } from '../utils/TarihYardimcisi';
import { alarmPayinaSigdir } from '../hatirlatma/ekPlan';
import { adimAnonsMetni } from '../hatirlatma/anonsYerTutucu';
import { orucGunuNedeni } from '../oruc/orucGunleri';
import type { OrucGunleri } from '../oruc/orucAyarlari';
import { orucAnonsMetni, orucBildirimMetni, teheccudAnilirMi } from '../oruc/orucMetinleri';
import { bicim, metin } from '../dil/aktifDil';

/** Bildirim id öneki — temizlik bu önekle SÜZER. */
export const ORUC_ID_ONEKI = 'oruc_sahur_';

/**
 * Kaç gün ileri bakılır. Android'de bir hafta (OEM 15 dk görevini öldürse de sahur kurulu
 * kalır); iOS 64 bekleyen sınırında diğer yüzeyler gibi üç gün.
 */
export const ORUC_UFKU_GUN = { android: 7, ios: 3 } as const;

export const orucKimlikOneki = (iso: string): string => `${ORUC_ID_ONEKI}${iso}`;

export interface OrucPlanAyarlari {
    aktif: boolean;
    gunler: OrucGunleri;
    adimlar: SeviyeAyari[];
}

export interface OrucPlanSecenekleri {
    /** Kaç gün ileri (bugün dahil). Varsayılan Android ufku. */
    ufukGun?: number;
    /** Android alarm payı (kronolojik). Verilmezse kesilmez. */
    alarmButcesi?: number;
}

export interface OrucPlanKaydi {
    id: string;
    zaman: Date;
    /** İmsağa kalan dakika. */
    oncedenDk: number;
    ilkMi: boolean;
    /** Oruç günü (YYYY-MM-DD). */
    tarih: string;
    /** O günün imsağı — pencerenin sonu (gerçek alarm geç tetikte burada atlar). */
    imsak: Date;
    baslik: string;
    govde: string;
    uyari: UyariPlani;
}

/**
 * Önümüzdeki oruç günlerinin sahur hatırlatmaları (kronolojik).
 * `gunAtlanirMi` (mazeret günü kapısı): o gün oruç tutulmaz, hatırlatma kurulmaz.
 */
export function orucPlaniOlustur(
    koordinat: { lat: number; lng: number },
    ayarlar: OrucPlanAyarlari,
    simdi: Date,
    gunAtlanirMi: (iso: string) => boolean = () => false,
    secenekler: OrucPlanSecenekleri = {}
): OrucPlanKaydi[] {
    if (!ayarlar.aktif || !Array.isArray(ayarlar.adimlar) || ayarlar.adimlar.length === 0) return [];
    const coordinates = new Coordinates(koordinat.lat, koordinat.lng);
    const enBuyukEsik = Math.max(...ayarlar.adimlar.map((a) => a.esikDk));
    const adimPlani = vakitUyariPlaniOlustur({ yon: 'cikisaDogru', seviyeler: ayarlar.adimlar }, enBuyukEsik);
    const ufuk = secenekler.ufukGun ?? ORUC_UFKU_GUN.android;
    const bugun = tarihiISOFormatinaCevir(simdi);

    const plan: OrucPlanKaydi[] = [];
    for (let i = 0; i < ufuk; i++) {
        const iso = gunEkle(bugun, i);
        if (!orucGunuNedeni(iso, ayarlar.gunler) || gunAtlanirMi(iso)) continue;
        const imsak = aktifPrayerTimes(coordinates, ISOTarihiDateNesnesiNeCevir(iso)).fajr;
        for (const [sira, uyari] of adimPlani.entries()) {
            const zaman = new Date(imsak.getTime() - uyari.kalanDk * 60000);
            if (!(zaman.getTime() > simdi.getTime())) continue; // NaN (kutup dairesi) da elenir
            const ilkMi = sira === 0;
            plan.push({
                id: ilkMi ? orucKimlikOneki(iso) : `${orucKimlikOneki(iso)}_${uyari.kalanDk}`,
                zaman,
                oncedenDk: uyari.kalanDk,
                ilkMi,
                tarih: iso,
                imsak,
                ...orucBildirimMetni(uyari.kalanDk, ilkMi, imsak),
                uyari: {
                    ...uyari,
                    anonsMetni: adimAnonsMetni(uyari.anonsMetni, { vakit: metin().oruc.alarmAdi, sureDk: uyari.kalanDk }, () =>
                        orucAnonsMetni(uyari.kalanDk)
                    ),
                },
            });
        }
    }
    plan.sort((a, b) => a.zaman.getTime() - b.zaman.getTime());
    return alarmPayinaSigdir(plan, secenekler.alarmButcesi);
}

/** Sahurun yanındaki SESSİZ bildirimler. */
export interface SahurEkKaydi {
    id: string;
    /** `teheccud`: çalan alarm kapanınca "Nasıl kılınır" düğmesi kaybolmasın; `sabah`: imsak girdi, yatmadan kıl. */
    tur: 'teheccud' | 'sabah';
    zaman: Date;
    tarih: string;
    baslik: string;
    govde: string;
}

type SahurGunu = Pick<OrucPlanKaydi, 'tarih' | 'imsak'>;

/** Bugün oruç günüyse ve imsak girmediyse. Son uyarısı çalmış günü plan artık taşımaz. */
export function bugununSahuru(
    koordinat: { lat: number; lng: number },
    ayarlar: OrucPlanAyarlari,
    simdi: Date,
    gunAtlanirMi: (iso: string) => boolean = () => false
): SahurGunu | undefined {
    const tarih = tarihiISOFormatinaCevir(simdi);
    if (!ayarlar.aktif || !ayarlar.adimlar?.length || !orucGunuNedeni(tarih, ayarlar.gunler) || gunAtlanirMi(tarih)) return undefined;
    const imsak = aktifPrayerTimes(new Coordinates(koordinat.lat, koordinat.lng), ISOTarihiDateNesnesiNeCevir(tarih)).fajr;
    return imsak > simdi ? { tarih, imsak } : undefined;
}

/**
 * Sahur planının sessiz ekleri. `vakitGirdiAcik`: "vakit girdi" bildirimi sabah için açıksa imsakta
 * ikinci bildirim kurulmaz. `bugun` (`bugununSahuru`): sahurda yeniden planlanınca sabah bildirimi düşmesin.
 */
export function sahurEkleriOlustur(plan: readonly OrucPlanKaydi[], vakitGirdiAcik: boolean, bugun?: SahurGunu): SahurEkKaydi[] {
    const m = metin();
    const ekler = plan
        .filter((k) => k.uyari.alarm === true && teheccudAnilirMi(k.oncedenDk, k.ilkMi))
        .map((k): SahurEkKaydi => ({
            id: `${orucKimlikOneki(k.tarih)}_teheccud`,
            tur: 'teheccud',
            zaman: k.zaman,
            tarih: k.tarih,
            baslik: m.nafile.adlar.teheccud,
            govde: m.anlar.teheccudVar,
        }));
    if (vakitGirdiAcik) return ekler;
    const gunler = new Map([...(bugun ? [bugun] : []), ...plan].map((k) => [k.tarih, k.imsak]));
    for (const [tarih, imsak] of gunler) {
        ekler.push({
            id: `${orucKimlikOneki(tarih)}_sabah`,
            tur: 'sabah',
            zaman: imsak,
            tarih,
            baslik: bicim(m.otomasyon.vakitGirdiBasligi, { ad: m.vakit.adlar.imsak }),
            govde: m.anlar.yatmadan,
        });
    }
    return ekler;
}

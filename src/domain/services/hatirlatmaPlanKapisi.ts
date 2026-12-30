/**
 * Ek hatırlatma yüzeylerinin "plan değişmediyse kurma" kapısı (cuma, camiye gitme, oruç,
 * nafile, gün sonu, yatış, takvim çakışması, vakit bildirimi). Muhafızın kapısıyla AYNI karar fonksiyonu
 * (`core/muhafiz/planParmakIzi`), fark parmak izinde: bu yüzeylerin planı ucuz ve saf
 * olduğu için girdiler değil ÜRETİLEN PLANIN KENDİSİ özetlenir → unutulan girdi olamaz
 * (plana girmeyip teslimde üretilen kart metni için dil ve saat dilimi ayrıca eklenir).
 *
 * Kapı yalnız 15 dk turunda (`okuyucu.degismediyseAtla`) ve Android'de açılır; ekran,
 * konum ve "Kıldım" yolları hep tam kurar, kaydı tazeler.
 */
import { Platform } from 'react-native';

import { aktifDil } from '../../core/dil/aktifDil';
import { DEPOLAMA_ANAHTARLARI, UYGULAMA } from '../../core/constants/UygulamaSabitleri';
import {
    MUHAFIZ_PLAN_KAYDI_SURUMU,
    muhafizPlanKaydiniCoz,
    muhafizPlaniAtlanabilirMi,
    type MuhafizPlanKaydi,
    type PlanKaydiOgesi,
} from '../../core/muhafiz/planParmakIzi';
import { kararliOzet } from '../../core/utils/kararliOzet';
import { Logger } from '../../core/utils/Logger';
import { Depolama } from '../../data/local/Depolama';
import type { MuhafizTeslimcisi, TeslimSonucu } from './MuhafizTeslimcisi';
import type { PlanliBildirimOkuyucu } from './planliBildirimOkuyucu';

export type HatirlatmaYuzeyi = 'cuma' | 'camiyeGit' | 'oruc' | 'nafile' | 'gunSonu' | 'yatis' | 'takvim' | 'vakitBildirim';

export interface PlanKaydedici {
    /** `sonuc` yoksa (hata ya da bildirmeyen teslim) kayıt eksik sayılır → sonraki tur kurar. */
    ekle(id: string, zaman: Date, sonuc: TeslimSonucu | void): void;
    /** Kurulum bitince çağrılır. */
    yaz(): Promise<void>;
}

const anahtar = (yuzey: HatirlatmaYuzeyi) => `${DEPOLAMA_ANAHTARLARI.HATIRLATMA_PLAN_KAYDI}_${yuzey}`;

/** Android 12'de izin geri alınınca sistem kurulu tetikleri siler ama expo listesi onları göstermeye devam eder. */
const tamAlarmIzni = async (): Promise<string> => {
    if (Platform.OS !== 'android') return '';
    const { tamAlarmIzniVarMi } = require('./MuhafizAlarmKoprusu') as typeof import('./MuhafizAlarmKoprusu');
    return String(await tamAlarmIzniVarMi());
};

/**
 * Alarm ya da sesli okuma iptal eden her yol çağırır: onların eksikliği yalnız TOPLAM
 * sayıyla ölçülür, başka yüzeyin alarmları silineni gizleyebilir.
 */
export async function hatirlatmaPlanKaydiniSil(yuzey: HatirlatmaYuzeyi): Promise<void> {
    try {
        await Depolama.sil(anahtar(yuzey));
    } catch (e) {
        Logger.warn('HatirlatmaPlanKapisi', `Kayit silinemedi: ${yuzey}`, e);
    }
}

/**
 * @returns `null` = cihazdaki kurulum bu planın aynısı, hiçbir şey yapma. Aksi hâlde
 *   temizle + kur ve sonucu dönen kaydediciye yaz. ASLA fırlatmaz, şüphede kurdurur.
 */
export async function hatirlatmaPlanKapisi(g: {
    yuzey: HatirlatmaYuzeyi;
    /** Cihaza giden her şey: metin, an, kanal, ses. Yalnız özeti saklanır. */
    plan: unknown;
    kimlikBizimMi: (id: string) => boolean;
    okuyucu: PlanliBildirimOkuyucu;
    /** Doğrudan expo'ya yazan yüzeyde (gün sonu, vakit bildirimi) yoktur. */
    teslimci?: MuhafizTeslimcisi;
}): Promise<PlanKaydedici | null> {
    const { yuzey, teslimci } = g;
    let parmakIzi: string | null = null;
    try {
        const baglam = teslimci ? await teslimci.planBaglamiImzasi?.() : await tamAlarmIzni();
        if (Platform.OS === 'android' && baglam !== undefined) {
            parmakIzi = kararliOzet([UYGULAMA.VERSIYON, aktifDil(), new Date().getTimezoneOffset(), baglam, g.plan]);
        }
        if (parmakIzi && g.okuyucu.degismediyseAtla) {
            const [ham, liste, sayilar] = await Promise.all([
                Depolama.ham(anahtar(yuzey)),
                g.okuyucu.oku(),
                teslimci?.kurulumSayilari?.() ?? { anons: null, alarm: null },
            ]);
            const karar = muhafizPlaniAtlanabilirMi({
                kayit: muhafizPlanKaydiniCoz(ham),
                parmakIzi,
                simdiMs: Date.now(),
                kuruluKimlikler: liste.map((b) => b.identifier).filter(g.kimlikBizimMi),
                bekleyenAnonsSayisi: sayilar.anons,
                bekleyenAlarmSayisi: sayilar.alarm,
            });
            if (karar.atla) return null;
            Logger.info('HatirlatmaPlanKapisi', `${yuzey} yeniden kuruluyor (${karar.neden})`);
        }
    } catch (e) {
        Logger.warn('HatirlatmaPlanKapisi', `${yuzey} kapisi okunamadi; tam kurulum`, e);
    }

    const ogeler: PlanKaydiOgesi[] = [];
    let eksik = false;
    return {
        ekle: (id, zaman, sonuc) => {
            if (!sonuc || sonuc.hata) eksik = true;
            const { bildirim, anons, alarm } = sonuc ?? {};
            ogeler.push({ id, zamanMs: zaman.getTime(), bildirim, anons, alarm });
        },
        yaz: async () => {
            if (!parmakIzi) return;
            const kayit: MuhafizPlanKaydi = {
                s: MUHAFIZ_PLAN_KAYDI_SURUMU,
                parmakIzi,
                kurulumMs: Date.now(),
                eksik,
                butceDoldu: teslimci ? (teslimci.butceDolduMu?.() ?? true) : false,
                ogeler,
            };
            try {
                await Depolama.yaz(anahtar(yuzey), kayit);
            } catch (e) {
                Logger.warn('HatirlatmaPlanKapisi', `Kayit yazilamadi: ${yuzey}`, e);
            }
        },
    };
}

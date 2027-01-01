/**
 * Açılış katmanının haberleşmesi: ekranlar "hazırım" der, sihirbaz "seccadeden gir" der,
 * katman (`AcilisKatmani`, App kökünde tek) dinler. Katman yoksa çağrılar etkisizdir.
 */
import type { SeccadeVakti } from './Seccade';

/** Kurulumdaki küçük seccadenin duruşu; tam ekrana buradan büyür. */
export interface KucukPoz {
    /** Tam ekran konumuna göre düşey kayma (dp). */
    y: number;
    /** Kıble açısı (derece). */
    aci: number;
    olcekX: number;
    olcekY: number;
    vakit: SeccadeVakti;
}

export type AcilisOlayi = { tur: 'hazir' } | { tur: 'gec' } | { tur: 'seccadedenGir'; poz: KucukPoz; kaplandi: () => void };

type Dinleyici = (olay: AcilisOlayi) => void;
let dinleyici: Dinleyici | null = null;
/** Katman bağlanmadan gelen haber kaybolmasın. */
let bekleyen: AcilisOlayi | null = null;

function yay(olay: AcilisOlayi): void {
    if (dinleyici) dinleyici(olay);
    else bekleyen = olay;
}

const hazir = { ekran: false, konum: false };
const hazirsaYay = (): void => {
    if (hazir.ekran && hazir.konum) yay({ tur: 'hazir' });
};

/** Altta gösterilecek ekran çizildi: seccadeden içeri girilebilir. */
export function acilisEkraniHazir(): void {
    hazir.ekran = true;
    hazirsaYay();
}

/** Konum diskten okundu (ya da okunamadı): ana ekran varsayılan şehrin saatini göstermez. */
export function acilisKonumuHazir(): void {
    hazir.konum = true;
    hazirsaYay();
}

/** Açılış sahnesi oynamasın (ilk kurulum kendi seccadesini serer). */
export const acilisiGec = (): void => yay({ tur: 'gec' });

/** Kurulumdaki seccade tam ekrana büyür; söz ekran kaplanınca (altı değiştirilebilir) çözülür. */
export const seccadedenGir = (poz: KucukPoz): Promise<void> =>
    new Promise((coz) => {
        hazir.ekran = false;
        if (dinleyici) dinleyici({ tur: 'seccadedenGir', poz, kaplandi: coz });
        else coz();
    });

export function acilisiDinle(yeni: Dinleyici): () => void {
    dinleyici = yeni;
    if (bekleyen) {
        const olay = bekleyen;
        bekleyen = null;
        yeni(olay);
    }
    return () => {
        if (dinleyici === yeni) dinleyici = null;
    };
}

/**
 * Sahur hatırlatmasının metinleri — üretici, servis ve "Akışı önizle" AYNI kaynaktan okur.
 * İbadete çağrı kaydı ("sen" + emir kipi, AGENTS.md istisnası). Nass yok: sahur hadisi
 * Türkçe dışında gösterilemez (hadis kuralı) ve her gece okunması değerini aşındırır.
 */
import { bicim, metin } from '../dil/aktifDil';
import { dakikaKisa, dakikaUzun } from '../dil/sure';

/** İmsaka bu kadar varsa sahur bildirimi teheccüdü de anar; daha azında öncelik sahurundur. */
export const TEHECCUD_EN_AZ_DK = 30;

export const teheccudAnilirMi = (kalanDk: number, ilk: boolean): boolean => ilk && kalanDk >= TEHECCUD_EN_AZ_DK;

export const orucBildirimMetni = (kalanDk: number, ilk: boolean): { baslik: string; govde: string } => {
    const m = metin().oruc;
    const sure = dakikaUzun(kalanDk);
    return {
        baslik: bicim(m.bildirimBaslik, { sure: dakikaKisa(kalanDk) }),
        govde: [
            bicim(ilk ? m.govdeIlk : m.govde, { sure }),
            ...(teheccudAnilirMi(kalanDk, ilk) ? [metin().yasayanSeri.teheccudVar] : []),
        ].join(' '),
    };
};

export const orucAnonsMetni = (kalanDk: number): string => bicim(metin().oruc.anons, { sure: dakikaUzun(kalanDk) });

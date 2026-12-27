/**
 * Sahur hatırlatmasının metinleri — üretici, servis ve "Akışı önizle" AYNI kaynaktan okur.
 * İbadete çağrı kaydı ("sen" + emir kipi, AGENTS.md istisnası). Nass yok: sahur hadisi
 * Türkçe dışında gösterilemez (hadis kuralı) ve her gece okunması değerini aşındırır.
 */
import { bicim, metin } from '../dil/aktifDil';
import { davetSozu, tekSatir } from '../icerik/davetSozu';
import { dakikaKisa, dakikaUzun } from '../dil/sure';

/** İmsaka bu kadar varsa sahur bildirimi teheccüdü de anar; daha azında öncelik sahurundur. */
export const TEHECCUD_EN_AZ_DK = 30;

export const teheccudAnilirMi = (kalanDk: number, ilk: boolean): boolean => ilk && kalanDk >= TEHECCUD_EN_AZ_DK;

export const orucBildirimMetni = (kalanDk: number, ilk: boolean, gun: Date = new Date()): { baslik: string; govde: string } => {
    const m = metin().oruc;
    const sure = dakikaUzun(kalanDk);
    const soz = davetSozu('sahur', gun, ilk ? 0 : kalanDk);
    const cumle = soz ? tekSatir(soz) : bicim(ilk ? m.govdeIlk : m.govde, { sure });
    return {
        baslik: bicim(m.bildirimBaslik, { sure: dakikaKisa(kalanDk) }),
        govde: [cumle, ...(teheccudAnilirMi(kalanDk, ilk) && !cumle.includes(metin().nafile.adlar.teheccud) ? [metin().anlar.teheccudVar] : [])].join('\n'),
    };
};

export const orucAnonsMetni = (kalanDk: number): string => bicim(metin().oruc.anons, { sure: dakikaUzun(kalanDk) });

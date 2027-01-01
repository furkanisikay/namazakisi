/**
 * Cihaz ağı eşleştirmesi (v2) — telefon tarafı. Tasarım §4.1, protokol `core/cihazAgi/eslesme.ts`.
 *
 * 1. `POST /esle` — geçici sırla şifreli `{cihaz, ist}`; alıcı 202 döner, kumandayla onay ister.
 * 2. `POST /esle-durum {ist}` 1,5 sn'de bir; yanıt sırla şifreli. Onayda üyeye özel anahtar
 *    gelir → `CihazAgiDeposu`'na (secure-store) yazılır ve hemen ilk eşitleme yapılır (konum).
 * Telefon ÖNCEDEN kendi ekranında "Şu TV'ye bağlanıyorsunuz: <ad>" onayını almış olmalı
 * (çağıran ekran sorar; derin bağlantı dahil — denetim D-01: onaysız HİÇBİR ŞEY gönderilmez).
 */
import { Platform } from 'react-native';
import { bicim, metin } from '../../core/dil/aktifDil';
import { base64Yaz, coz, esleIstekAad, esleYanitAad, sifrele } from '../../core/cihazAgi/kanal';
import { eslesmeYanitiniCoz, type EslesmeQr } from '../../core/cihazAgi/eslesme';
import { CihazAgiDeposu } from '../../data/local/CihazAgiDeposu';
import { Logger } from '../../core/utils/Logger';
import { rastgeleBaytlar, yereleGonder } from './CihazAgiTasima';
import { saateTvyiBildir } from './TvSenkronServisi';
// Döngü yok: CihazEsServisi bu modülü yalnız çağrı anında `require` eder.
import { buCihazinTuru } from './CihazEsServisi';

export type EslesmeSonucu = 'onay' | 'red' | 'zamanAsimi' | 'ulasilamadi' | 'gecersiz' | 'iptal';

const YOKLAMA_MS = 1500;
const AZAMI_BEKLEME_MS = 150_000;

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

/**
 * Kullanıcıya görünen cihaz adı (TV'nin onay diyaloğunda ve eşin Cihazlarım listesinde okunur):
 * marka + tür. Tablet "telefon" diye görünmesin diye tür `buCihazinTuru`'ndan gelir.
 */
export function telefonAdi(tur: 'tablet' | 'telefon' = buCihazinTuru()): string {
    const c = (Platform.constants ?? {}) as { Brand?: string; Model?: string };
    if (Platform.OS === 'ios') return tur === 'tablet' ? 'iPad' : 'iPhone'; // dil-haric: ürün adı
    // Marka adı ASCII'dir ("samsung"); ilk harf yerel ayardan bağımsız büyütülür (Türkçe i/İ tuzağı).
    const ham = (c.Brand ?? '').trim() || 'Android'; // dil-haric: marka
    const ilk = ham.charAt(0);
    const marka = `${ilk >= 'a' && ilk <= 'z' ? String.fromCharCode(ilk.charCodeAt(0) - 32) : ilk}${ham.slice(1)}`;
    return bicim(metin().cihaz.cihazAdi[tur], { marka }).slice(0, 40);
}

export async function esles(
    qr: EslesmeQr,
    secenek: {
        iptalMi?: () => boolean;
        bekle?: (ms: number) => Promise<void>;
        simdi?: () => number;
        /** Çift yönlü eş (tablet/telefon): karşı taraf bize geri ulaşabilsin diye kimlik + adres + port. */
        kendi?: { kimlik: string; adres: string; port: number; tur: 'tablet' | 'telefon' };
    } = {},
): Promise<EslesmeSonucu> {
    const bekle = secenek.bekle ?? ((ms: number) => new Promise<void>((c) => setTimeout(c, ms)));
    const simdi = secenek.simdi ?? Date.now;
    const ist = hex(rastgeleBaytlar(8));
    const iv = rastgeleBaytlar(12);
    const govde = JSON.stringify({
        v: 2,
        iv: base64Yaz(iv),
        ct: await sifrele(qr.sir, iv, esleIstekAad(qr.aliciKimlik), JSON.stringify({ cihaz: telefonAdi(), ist, ...(secenek.kendi ?? {}) })),
    });
    try {
        const y = await yereleGonder(qr.adres, qr.port, '/esle', govde);
        if (y.kod === 403) return 'gecersiz';
        if (y.kod !== 202) return 'ulasilamadi';
    } catch (e) {
        Logger.info('CihazEslesme', 'Eşleştirme isteği gönderilemedi', { hata: String(e) });
        return 'ulasilamadi';
    }

    const bitis = simdi() + AZAMI_BEKLEME_MS;
    while (simdi() < bitis) {
        if (secenek.iptalMi?.()) return 'iptal';
        await bekle(YOKLAMA_MS);
        let yanit;
        try {
            yanit = await yereleGonder(qr.adres, qr.port, '/esle-durum', JSON.stringify({ ist }));
        } catch {
            continue;
        }
        if (yanit.kod !== 200) return yanit.kod === 403 ? 'zamanAsimi' : 'ulasilamadi';
        let zarf: { iv?: string; ct?: string };
        try {
            zarf = JSON.parse(yanit.govde) as { iv?: string; ct?: string };
        } catch {
            return 'gecersiz';
        }
        const durum = eslesmeYanitiniCoz(await coz(qr.sir, zarf.iv ?? '', esleYanitAad(qr.aliciKimlik, ist), zarf.ct ?? ''));
        if (!durum) return 'gecersiz';
        if (durum.durum === 'bekliyor') continue;
        if (durum.durum === 'red') return 'red';
        const kaydedildi = await CihazAgiDeposu.kaydet({
            tur: qr.tur === 'tv' ? 'tv' : (qr.aliciTuru ?? 'tablet'),
            aliciKimlik: qr.aliciKimlik,
            aliciAdi: durum.aliciAdi || qr.aliciAdi,
            uye: durum.uye,
            anahtar: durum.anahtar,
            adres: qr.adres,
            port: qr.port,
            n: 0,
            durumumSayilsin: false,
            tvHatirlat: true,
            eklenmeMs: Date.now(),
            sonEsitlemeMs: 0,
            durum: 'tamam',
        }).then(() => true, () => false);
        // Güvenli depo şu an okunamıyor/yazılamıyor: ekran "yeniden deneyin" desin.
        if (kaydedildi && qr.tur === 'tv') saateTvyiBildir();
        return kaydedildi ? 'onay' : 'ulasilamadi';
    }
    return 'zamanAsimi';
}

/**
 * Takvim Entegrasyonu Servisi
 * Namaz vakitleri icin cihaz takvim etkinlikleri olusturma
 */

import * as Calendar from 'expo-calendar/legacy';
import { Platform } from 'react-native';
import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../../core/vakit/aktifHesap';
import { Logger } from '../../core/utils/Logger';
import { UYGULAMA_TAKVIM_NOTU } from '../../core/takvimCakisma/takvimCakismaAyarlari';
import { TAKVIM_AZAMI_GUN } from '../../core/takvim/aktarimOzeti';
import { aktifDil, bicim, sozluk } from '../../core/dil/aktifDil';
import type { DilKodu } from '../../core/dil/diller';

// Domain-local tipler — presentation/store'a bağımlılık olmadan yapısal uyum sağlar
type TakvimVakitAdi = 'imsak' | 'ogle' | 'ikindi' | 'aksam' | 'yatsi';
type BaslangicTipi = 'vakit_oncesi' | 'vakit_girisi' | 'vakit_sonrasi';

interface VakitTakvimAyari {
    aktif: boolean;
    sureDakika: number;
    baslangicTipi: BaslangicTipi;
    dakika: number;
}

interface TakvimAyarlari {
    takvimId: string | null;
    kaciGunIlerisi: number;
    vakitAyarlari: Record<TakvimVakitAdi, VakitTakvimAyari>;
}

// Tek kaynak: çakışma taraması (issue #291) bu nottaki etkinlikleri HARİÇ tutar.
const OLUSTURULDU_NOTU = UYGULAMA_TAKVIM_NOTU;

/** Etkinlik başlığı (etkin dilde ya da verilen dilde): "Öğle Namazı" / "Dhuhr prayer". */
export function takvimEtkinlikBasligi(vakit: TakvimVakitAdi, kod: DilKodu = aktifDil()): string {
    const s = sozluk(kod);
    return bicim(s.takvim.etkinlikBasligi, { ad: s.vakit.adlar[vakit] });
}

export class TakvimServisi {
    private static instance: TakvimServisi;

    private constructor() {}

    public static getInstance(): TakvimServisi {
        if (!TakvimServisi.instance) {
            TakvimServisi.instance = new TakvimServisi();
        }
        return TakvimServisi.instance;
    }

    /**
     * İzni ister. "Verilmedi" yanıtında durum bir kez daha OKUNUR (takvim çakışması
     * ile aynı ders, v0.31.0 iç testi: verilmiş izin "verilmedi" görünebiliyordu);
     * ham durum + `canAskAgain` loglanır.
     */
    public async izinIste(): Promise<boolean> {
        let istek: { status?: unknown; canAskAgain?: unknown } | null = null;
        try {
            istek = await Calendar.requestCalendarPermissionsAsync();
            if (istek.status === 'granted') return true;
        } catch (hata) {
            Logger.error('TakvimServisi', 'Takvim izni istenemedi', hata);
        }
        try {
            const okuma = await Calendar.getCalendarPermissionsAsync();
            Logger.info(
                'TakvimServisi',
                `Takvim izni: istek status=${String(istek?.status)} canAskAgain=${String(istek?.canAskAgain)} / okuma status=${String(okuma.status)} canAskAgain=${String(okuma.canAskAgain)}`
            );
            return okuma.status === 'granted';
        } catch {
            return false;
        }
    }

    public async cihazTakvimleriniGetir(): Promise<Array<{ id: string; title: string; color: string; birincil: boolean }>> {
        try {
            const izin = await this.izinIste();
            if (!izin) return [];

            const takvimler = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
            return takvimler
                .filter(t => t.allowsModifications)
                .map(t => ({
                    id: t.id,
                    title: t.title,
                    color: t.color || '#007AFF',
                    // Android: hesabın ana takvimi (iOS alanı doldurmaz).
                    birincil: t.isPrimary === true,
                }));
        } catch (hata) {
            Logger.error('TakvimServisi', 'Takvimler getirilemedi', hata);
            return [];
        }
    }

    public async eskiOlaylariTemizle(takvimId: string, gunSayisi: number): Promise<void> {
        try {
            const bugun = new Date();
            bugun.setHours(0, 0, 0, 0);
            const bitis = new Date(bugun);
            // Kullanici gun sayisini dusurse (ornegin 90->7) eski etkinliklerin yetim kalmamasi icin
            // her zaman ekranin izin verdigi en uzun araligi temizle
            const temizlemeGunSayisi = Math.max(gunSayisi, TAKVIM_AZAMI_GUN);
            bitis.setDate(bitis.getDate() + temizlemeGunSayisi);

            const etkinlikler = await Calendar.getEventsAsync([takvimId], bugun, bitis);
            const silinecekler = etkinlikler.filter(e => e.notes?.includes(OLUSTURULDU_NOTU));

            await Promise.all(
                silinecekler.map(e => Calendar.deleteEventAsync(e.id).catch(() => {}))
            );
        } catch (hata) {
            Logger.error('TakvimServisi', 'Eski olaylar temizlenemedi', hata);
        }
    }

    private hesaplaBaslangic(
        girisSaati: Date,
        cikisSaati: Date,
        baslangicTipi: TakvimAyarlari['vakitAyarlari'][TakvimVakitAdi]['baslangicTipi'],
        dakika: number
    ): Date {
        const ms = dakika * 60 * 1000;
        switch (baslangicTipi) {
            case 'vakit_girisi':
                return new Date(girisSaati);
            case 'vakit_sonrasi':
                return new Date(girisSaati.getTime() + ms);
            case 'vakit_oncesi':
                return new Date(cikisSaati.getTime() - ms);
        }
    }

    public async etkinlikleriGetir(
        takvimIds: string[],
        baslangicTarih: Date,
        bitisTarih: Date,
        vakitBasliklari?: string[]
    ): Promise<Array<{ id: string; title: string; startDate: Date; takvimId: string }>> {
        const izin = await this.izinIste();
        if (!izin) return [];

        const sonuclar: Array<{ id: string; title: string; startDate: Date; takvimId: string }> = [];

        for (const takvimId of takvimIds) {
            try {
                const etkinlikler = await Calendar.getEventsAsync([takvimId], baslangicTarih, bitisTarih);
                for (const e of etkinlikler) {
                    if (!e.notes?.includes(OLUSTURULDU_NOTU)) continue;
                    if (vakitBasliklari && vakitBasliklari.length > 0 && !vakitBasliklari.includes(e.title)) continue;
                    sonuclar.push({
                        id: e.id,
                        title: e.title,
                        startDate: new Date(e.startDate as string),
                        takvimId,
                    });
                }
            } catch (hata) {
                Logger.error('TakvimServisi', `Takvim ${takvimId} sorgulanamadı`, hata);
            }
        }

        return sonuclar.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
    }

    /** Silinemeyen etkinliklerin kimliklerini döndürür (boş = hepsi silindi). */
    public async etkinlikleriSil(eventIds: string[]): Promise<string[]> {
        const silinemeyen: string[] = [];
        for (const id of eventIds) {
            try {
                await Calendar.deleteEventAsync(id);
            } catch (hata) {
                Logger.error('TakvimServisi', `Etkinlik ${id} silinemedi`, hata);
                silinemeyen.push(id);
            }
        }
        return silinemeyen;
    }

    /** `oncekiTakvimId`: son aktarımın takvimi; takvim değiştiyse oradaki eski etkinlikler de silinir. */
    public async takvimOlaylariOlustur(
        ayarlar: TakvimAyarlari,
        koordinatlar: { lat: number; lng: number },
        oncekiTakvimId: string | null = null
    ): Promise<number> {
        const izin = await this.izinIste();
        if (!izin) {
            throw new Error('Takvim izni reddedildi');
        }

        if (!ayarlar.takvimId) {
            throw new Error('Takvim seçilmedi');
        }

        await this.eskiOlaylariTemizle(ayarlar.takvimId, ayarlar.kaciGunIlerisi);

        const coordinates = new Coordinates(koordinatlar.lat, koordinatlar.lng);
        let toplamOlusturulan = 0;
        let basarisiz = 0;

        // IANA timezone: 'local' gecersiz, cihazin gercek timezone'unu al
        const deviceTimeZone = Platform.OS === 'android'
            ? Intl.DateTimeFormat().resolvedOptions().timeZone
            : undefined;

        // Sequential loop: 150 eşzamanlı IPC yerine sırayla yazarak takvim DB'yi aşırı yüklemiyoruz
        for (let g = 0; g < ayarlar.kaciGunIlerisi; g++) {
            const tarih = new Date();
            tarih.setDate(tarih.getDate() + g);
            tarih.setHours(0, 0, 0, 0);

            const pt = aktifPrayerTimes(coordinates, tarih);

            const yarinTarih = new Date(tarih);
            yarinTarih.setDate(yarinTarih.getDate() + 1);
            const ptYarin = aktifPrayerTimes(coordinates, yarinTarih);

            const girisSaatleri: Record<TakvimVakitAdi, Date> = {
                imsak:  pt.fajr,
                ogle:   pt.dhuhr,
                ikindi: pt.asr,
                aksam:  pt.maghrib,
                yatsi:  pt.isha,
            };

            const cikisSaatleri: Record<TakvimVakitAdi, Date> = {
                imsak:  pt.sunrise,
                ogle:   pt.asr,
                ikindi: pt.maghrib,
                aksam:  pt.isha,
                yatsi:  ptYarin.fajr,
            };

            const vakitSiralari: TakvimVakitAdi[] = ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'];

            for (const vakit of vakitSiralari) {
                const vakitAyari = ayarlar.vakitAyarlari[vakit];
                if (!vakitAyari.aktif) continue;

                const startDate = this.hesaplaBaslangic(
                    girisSaatleri[vakit],
                    cikisSaatleri[vakit],
                    vakitAyari.baslangicTipi,
                    vakitAyari.dakika
                );
                const endDate = new Date(startDate.getTime() + vakitAyari.sureDakika * 60 * 1000);

                try {
                    await Calendar.createEventAsync(ayarlar.takvimId!, {
                        title: takvimEtkinlikBasligi(vakit),
                        startDate,
                        endDate,
                        notes: OLUSTURULDU_NOTU,
                        timeZone: deviceTimeZone,
                    });
                    toplamOlusturulan++;
                } catch (hata) {
                    basarisiz++;
                    Logger.error('TakvimServisi', `${vakit} etkinliği oluşturulamadı`, hata);
                }
            }
        }

        if (basarisiz > 0 && toplamOlusturulan === 0) {
            throw new Error(sozluk(aktifDil()).takvim.sayfa.olusturmaHatasi);
        }
        // Yenileri yazıldıktan SONRA: yazma başarısızsa eski takvimdekiler yerinde kalsın.
        if (oncekiTakvimId && oncekiTakvimId !== ayarlar.takvimId) {
            await this.eskiOlaylariTemizle(oncekiTakvimId, ayarlar.kaciGunIlerisi);
        }

        Logger.info('TakvimServisi', `${toplamOlusturulan} takvim etkinliği oluşturuldu`);
        return toplamOlusturulan;
    }
}

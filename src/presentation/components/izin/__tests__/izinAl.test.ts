/** İzin kapısı: izin yetiyorsa kart HİÇ çıkmaz; yetmiyorsa önce açıklama kartına gidilir. */
const mockIzinOku = jest.fn();
jest.mock('../../../../domain/services/IzinServisi', () => ({ ayardaBiter: () => false, izinOku: (...a: unknown[]) => mockIzinOku(...a) }));

import { izinAl, izinHostuBagla, type IzinIstegi } from '../izinAl';
import type { IzinTuru } from '../../../../core/cihaz/izinTurleri';

const TURLER: Record<IzinTuru, true> = {
    bildirim: true, konum: true, cami: true, yol: true, dnd: true, kible: true, qr: true, yerelAg: true,
    takvim: true, takvimEkle: true, alarm: true, tamEkran: true, sayac: true,
};

describe('izinAl', () => {
    let istekler: IzinIstegi[];
    let ayir: () => void;
    beforeEach(() => {
        istekler = [];
        ayir = izinHostuBagla((i) => istekler.push(i));
    });
    afterEach(() => ayir());

    it.each(Object.keys(TURLER) as IzinTuru[])('%s: izin varken kart çıkmaz', async (tur) => {
        mockIzinOku.mockResolvedValue('verildi');
        await expect(izinAl(tur)).resolves.toBe(true);
        expect(istekler).toHaveLength(0);
    });

    it('izin okunamıyorsa kart çıkmaz, iş sürer', async () => {
        mockIzinOku.mockResolvedValue(null);
        await expect(izinAl('takvim')).resolves.toBe(true);
        expect(istekler).toHaveLength(0);
    });

    it.each(['sorulabilir', 'reddedildi'] as const)('izin %s ise kart açılır, sonucu kart söyler', async (durum) => {
        mockIzinOku.mockResolvedValue(durum);
        const soz = izinAl('konum');
        await Promise.resolve();
        await Promise.resolve();
        expect(istekler).toEqual([expect.objectContaining({ tur: 'konum', durum })]);
        istekler[0].bitir(false);
        await expect(soz).resolves.toBe(false);
    });

    it('izin her dokunuşta yeniden okunur: sonradan kaldırılmışsa kart çıkar', async () => {
        mockIzinOku.mockResolvedValueOnce('verildi').mockResolvedValueOnce('reddedildi');
        await izinAl('bildirim');
        expect(istekler).toHaveLength(0);
        const soz = izinAl('bildirim');
        await new Promise((r) => setTimeout(r, 0));
        expect(istekler).toHaveLength(1);
        istekler[0].bitir(true);
        await expect(soz).resolves.toBe(true);
    });

    it('çift dokunuş tek kart açar, başka izin araya giremez', async () => {
        mockIzinOku.mockResolvedValue('sorulabilir');
        const ilk = izinAl('kible');
        const ikinci = izinAl('kible');
        await expect(izinAl('takvim')).resolves.toBe(false);
        expect(istekler).toHaveLength(1);
        istekler[0].bitir(true);
        await expect(Promise.all([ilk, ikinci])).resolves.toEqual([true, true]);
    });

    it('kart en son bağlanan hostta çıkar; host yoksa izin verilmemiş sayılır', async () => {
        mockIzinOku.mockResolvedValue('sorulabilir');
        const modalHostu = jest.fn((i: IzinIstegi) => i.bitir(true));
        const modaliAyir = izinHostuBagla(modalHostu);
        await expect(izinAl('dnd')).resolves.toBe(true);
        expect(modalHostu).toHaveBeenCalledTimes(1);
        expect(istekler).toHaveLength(0);
        modaliAyir();
        ayir();
        await expect(izinAl('dnd')).resolves.toBe(false);
    });
});

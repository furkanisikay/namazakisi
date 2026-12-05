/**
 * Takvim izni isteği (issue #291, v0.31.0 iç testi): istek "verilmedi" derse
 * gerçek durum yeniden OKUNUR; `canAskAgain` doğru yolu (tekrar dene / ayarlar) seçer.
 */
const mockIste = jest.fn();
const mockOku = jest.fn();
const mockTakvimler = jest.fn();
const mockEtkinlikler = jest.fn();
jest.mock('expo-calendar/legacy', () => ({
    EntityTypes: { EVENT: 'event' },
    requestCalendarPermissionsAsync: (...a: unknown[]) => mockIste(...a),
    getCalendarPermissionsAsync: (...a: unknown[]) => mockOku(...a),
    getCalendarsAsync: (...a: unknown[]) => mockTakvimler(...a),
    getEventsAsync: (...a: unknown[]) => mockEtkinlikler(...a),
}));
const mockInfo = jest.fn();
jest.mock('../../../core/utils/Logger', () => ({
    Logger: { info: (...a: unknown[]) => mockInfo(...a), warn: jest.fn(), error: jest.fn() },
}));

import { cakismaEtkinlikleriniOku, cakismaTakvimleriniListele, takvimIzniIste } from '../TakvimEtkinlikOkuyucu';

beforeEach(() => {
    jest.clearAllMocks();
    mockIste.mockResolvedValue({ status: 'granted', canAskAgain: true, granted: true });
    mockOku.mockResolvedValue({ status: 'denied', canAskAgain: true, granted: false });
});

describe('takvimIzniIste', () => {
    it('istek verildiyse yeniden okumaz', async () => {
        await expect(takvimIzniIste()).resolves.toEqual({ verildi: true, tekrarSorulabilir: true });
        expect(mockOku).not.toHaveBeenCalled();
    });

    it('istek "denied" dese de okuma "granted" ise VERİLDİ sayılır', async () => {
        mockIste.mockResolvedValue({ status: 'denied', canAskAgain: true, granted: false });
        mockOku.mockResolvedValue({ status: 'granted', canAskAgain: true, granted: true });
        await expect(takvimIzniIste()).resolves.toEqual({ verildi: true, tekrarSorulabilir: true });
    });

    it('istek fırlatırsa da okuma belirler', async () => {
        mockIste.mockRejectedValue(new Error('Another permissions request is in progress'));
        mockOku.mockResolvedValue({ status: 'granted', canAskAgain: true, granted: true });
        await expect(takvimIzniIste()).resolves.toEqual({ verildi: true, tekrarSorulabilir: true });
    });

    it('kalıcı ret: canAskAgain false → tekrar sorulamaz; ham durum loglanır', async () => {
        mockIste.mockResolvedValue({ status: 'denied', canAskAgain: false, granted: false });
        mockOku.mockResolvedValue({ status: 'denied', canAskAgain: false, granted: false });
        await expect(takvimIzniIste()).resolves.toEqual({ verildi: false, tekrarSorulabilir: false });
        expect(mockInfo).toHaveBeenCalledWith('TakvimEtkinlikOkuyucu', expect.stringContaining('canAskAgain=false'));
    });

    it('ret ama yeniden sorulabilir', async () => {
        mockIste.mockResolvedValue({ status: 'denied', canAskAgain: true, granted: false });
        await expect(takvimIzniIste()).resolves.toEqual({ verildi: false, tekrarSorulabilir: true });
    });
});

describe('cakismaEtkinlikleriniOku — eşzamanlı çağrılar (Promise.all)', () => {
    const bas = new Date(2026, 9, 12);
    const bit = new Date(2026, 9, 20);
    const etkinlik = {
        startDate: new Date(2026, 9, 13, 14, 0).toISOString(),
        endDate: new Date(2026, 9, 13, 15, 0).toISOString(),
        allDay: false,
        availability: 'busy',
        status: 'confirmed',
        title: 'Toplantı',
        notes: '',
    };

    beforeEach(() => {
        mockOku.mockResolvedValue({ status: 'granted' });
        mockTakvimler.mockResolvedValue([{ id: 'is' }]);
        mockEtkinlikler.mockResolvedValue([etkinlik]);
    });

    it('aynı aralığın eşzamanlı okumaları TEK köprü turunu paylaşır, sonuçlar bağımsız kopyadır', async () => {
        const [a, b] = await Promise.all([cakismaEtkinlikleriniOku(bas, bit), cakismaEtkinlikleriniOku(bas, bit)]);
        expect(mockEtkinlikler).toHaveBeenCalledTimes(1);
        expect(a).toEqual(b);
        expect(a.durum === 'tamam' && b.durum === 'tamam' && a.etkinlikler !== b.etkinlikler).toBe(true);
    });

    it('ardışık okuma KALICI önbelleğe takılmaz (takvim dışarıdan değişir)', async () => {
        await cakismaEtkinlikleriniOku(bas, bit);
        await cakismaEtkinlikleriniOku(bas, bit);
        expect(mockEtkinlikler).toHaveBeenCalledTimes(2);
    });

    it('farklı aralıklar paylaşılmaz; hata paylaşılan çağrılara aynen döner ve sonraki tur yeniden dener', async () => {
        await Promise.all([cakismaEtkinlikleriniOku(bas, bit), cakismaEtkinlikleriniOku(bas, new Date(2026, 9, 21))]);
        expect(mockEtkinlikler).toHaveBeenCalledTimes(2);
        mockEtkinlikler.mockRejectedValueOnce(new Error('binder'));
        const [x, y] = await Promise.all([cakismaEtkinlikleriniOku(bas, bit), cakismaEtkinlikleriniOku(bas, bit)]);
        expect(x).toEqual({ durum: 'hata' });
        expect(y).toEqual({ durum: 'hata' });
        await expect(cakismaEtkinlikleriniOku(bas, bit)).resolves.toMatchObject({ durum: 'tamam' });
    });
});

describe('sayılan takvimler (dışlama listesi)', () => {
    const an = (g: number, s: number) => new Date(2026, 9, g, s, 0).toISOString();
    const etkinlik = (calendarId: string, ek: Record<string, unknown> = {}) => ({
        calendarId, startDate: an(13, 14), endDate: an(13, 15), availability: 'busy', status: 'confirmed', title: 'x', notes: '', ...ek,
    });

    beforeEach(() => {
        mockOku.mockResolvedValue({ status: 'granted' });
        mockTakvimler.mockResolvedValue([
            { id: 'ben', title: 'Kişisel', color: '#111', source: { name: 'hesap' } },
            { id: 'aile', title: 'Aile', color: '#222' },
            { id: 'dogum', title: 'Doğum günleri', type: 'birthdays' },
        ]);
    });

    it('dışlanan takvim OKUNMAZ; dışlama okuma anahtarına girer (paylaşım karışmaz)', async () => {
        mockEtkinlikler.mockResolvedValue([]);
        const bas = new Date(2026, 9, 12);
        const bit = new Date(2026, 9, 20);
        await Promise.all([cakismaEtkinlikleriniOku(bas, bit, ['aile']), cakismaEtkinlikleriniOku(bas, bit)]);
        expect(mockEtkinlikler).toHaveBeenCalledTimes(2);
        expect(mockEtkinlikler).toHaveBeenCalledWith(['ben'], bas, bit);
        expect(mockEtkinlikler).toHaveBeenCalledWith(['ben', 'aile'], bas, bit);
    });

    it('hepsi dışlanırsa köprü çağrılmaz, boş liste döner (uyarı yok)', async () => {
        await expect(cakismaEtkinlikleriniOku(new Date(2026, 9, 12), new Date(2026, 9, 20), ['ben', 'aile'])).resolves.toEqual({
            durum: 'tamam',
            etkinlikler: [],
        });
        expect(mockEtkinlikler).not.toHaveBeenCalled();
    });

    it('liste: takvim başına YALNIZ sayılacak etkinlik sayısı (tüm gün / boş / belki sayılmaz), doğum günü takvimi yok', async () => {
        mockEtkinlikler.mockResolvedValue([
            etkinlik('aile'),
            etkinlik('aile', { startDate: an(14, 10), endDate: an(14, 11) }),
            etkinlik('aile', { allDay: true }),
            etkinlik('ben', { availability: 'free' }),
            etkinlik('ben', { status: 'tentative' }),
        ]);
        const sonuc = await cakismaTakvimleriniListele(new Date(2026, 9, 12));
        expect(sonuc).toEqual({
            durum: 'tamam',
            takvimler: [
                { id: 'ben', ad: 'Kişisel', renk: '#111', hesap: 'hesap', yakinEtkinlik: 0 },
                { id: 'aile', ad: 'Aile', renk: '#222', hesap: null, yakinEtkinlik: 2 },
            ],
        });
    });

    it('liste: izin yoksa izinYok, köprü hatasında hata (fırlatmaz)', async () => {
        mockOku.mockResolvedValue({ status: 'denied' });
        await expect(cakismaTakvimleriniListele()).resolves.toEqual({ durum: 'izinYok' });
        mockOku.mockResolvedValue({ status: 'granted' });
        mockTakvimler.mockRejectedValue(new Error('binder'));
        await expect(cakismaTakvimleriniListele()).resolves.toEqual({ durum: 'hata' });
    });
});

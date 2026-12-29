/** Sahne sayılanı gösterir: rekâtın sayısı kadar titreşim, fazlada iki uzun, yanılınca kipinde sessizlik. */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { RekatSahnesi } from '../RekatSahnesi';

jest.mock('../../../../core/theme', () => ({
    useRenkler: () => ({ birincil: '#00AA00', metin: '#000000', durum: { tehlike: '#CC0000' } }),
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));
let mockAcik = true;
jest.mock('../../hareket/dongu', () => ({ useDonguAcik: () => mockAcik }));

type P = React.ComponentProps<typeof RekatSahnesi>;
const ciz = (p: Partial<P>) => render(<RekatSahnesi yanilinca={false} yazi="Cebinizde sayar" {...p} />);
const say = (p: Partial<P>) => {
    const e = ciz(p);
    const sonuc = [e.queryByTestId('rekat-sayi')?.props.children ?? null, e.queryAllByTestId(/^rekat-titresim/).length];
    e.unmount();
    return sonuc;
};

describe('RekatSahnesi', () => {
    beforeEach(() => (mockAcik = true));

    it('sayımda gelinen rekât ve o kadar titreşim görünür; kare sayfası yüklenmez', () => {
        expect(say({ sayim: { rekat: 3, beklenen: 4 } })).toEqual([3, 3]);
        expect(ciz({ sayim: { rekat: 3, beklenen: 4 } }).queryByTestId('rekat-kareler', { includeHiddenElements: true })).toBeNull();
    });
    it('fazla rekâtta iki uzun titreşim; yalnız fazlada titriyorsa öncesi sessizdir', () => {
        expect(say({ sayim: { rekat: 4, beklenen: 3 } })).toEqual([4, 2]);
        expect(say({ yanilinca: true, sayim: { rekat: 3, beklenen: 3 } })).toEqual([3, 0]);
        expect(say({ yanilinca: true, sayim: { rekat: 4, beklenen: 3 } })).toEqual([4, 2]);
    });
    it('namaza durulması beklenirken sayı yok, cümle var', () => {
        expect(say({ sayim: { rekat: null, beklenen: 4 } })).toEqual([null, 0]);
        expect(ciz({ sayim: { rekat: null, beklenen: 4 } }).getByText('Cebinizde sayar')).toBeTruthy();
    });
    it('girişte örnek resim gelince başlar; 1. rekât ayaktayken titremez', () => {
        const e = ciz({});
        expect(e.queryByTestId('rekat-sayi')).toBeNull();
        fireEvent(e.getByTestId('rekat-kareler', { includeHiddenElements: true }), 'load');
        expect(e.getByText('Örnek')).toBeTruthy();
        expect(e.getByTestId('rekat-sayi').props.children).toBe(1);
        expect(e.queryByTestId('rekat-titresim-yanik')).toBeNull();
    });
    it('hareket kapalıysa örnek oynamaz ama seçilen titreşim hissedilir', () => {
        mockAcik = false;
        const onTitre = jest.fn();
        const e = ciz({ onTitre });
        expect(e.queryByTestId('rekat-kareler', { includeHiddenElements: true })).toBeNull();
        expect(onTitre).not.toHaveBeenCalled();
        act(() => e.rerender(<RekatSahnesi yanilinca={false} yazi="x" oyun={1} onTitre={onTitre} />));
        expect(onTitre).toHaveBeenCalledTimes(1);
    });
});

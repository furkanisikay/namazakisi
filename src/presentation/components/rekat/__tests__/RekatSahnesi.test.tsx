/** Kutular sayılanı gösterir: akşam üç rekâttır, bitince dört kutu yanmaz. */
import React from 'react';
import { render } from '@testing-library/react-native';
import { RekatSahnesi } from '../RekatSahnesi';

jest.mock('../../../../core/theme', () => ({ useRenkler: () => ({ birincil: '#00AA00', sinir: '#CCCCCC', arkaplan: '#FFFFFF', metin: '#000000', metinIkincil: '#777777' }) }));
jest.mock('../../hareket/dongu', () => ({ useDonguAcik: () => true, useDonguAnimasyonu: jest.fn() }));

const { useDonguAnimasyonu } = jest.requireMock('../../hareket/dongu') as { useDonguAnimasyonu: jest.Mock };
const kutular = (p: React.ComponentProps<typeof RekatSahnesi>) =>
    render(<RekatSahnesi {...p} />)
        .getAllByTestId(/^rekat-kutu-/, { includeHiddenElements: true })
        .map((k) => {
            const s = [k.props.style].flat().reduce((a, b) => ({ ...a, ...b }), {});
            return s.borderColor === '#00AA00' ? 'simdi' : s.backgroundColor === '#FFFFFF' ? 'bos' : 'gecti';
        });

describe('RekatSahnesi', () => {
    it('sayarken geçilen dolu, gelinen çerçeveli, kalan boş', () =>
        expect(kutular({ rekat: 2, beklenen: 3 })).toEqual(['gecti', 'simdi', 'bos']));
    it('bitince yalnız kılınan farzın kutuları yanar ve sahne durur', () => {
        expect(kutular({ rekat: null, sonuc: 3 })).toEqual(['simdi', 'simdi', 'simdi']);
        expect(useDonguAnimasyonu.mock.lastCall?.[0]).toBe(false);
    });
    it('sayım yokken dört kutuluk tanıtım oynar', () => {
        expect(kutular({ rekat: null })).toHaveLength(4);
        expect(useDonguAnimasyonu.mock.lastCall?.[0]).toBe(true);
    });
});

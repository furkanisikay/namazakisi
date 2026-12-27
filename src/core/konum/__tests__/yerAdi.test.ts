import { yerAdi } from '../yerAdi';

it('Türkiye: mahalle değil ilçe gösterilir', () => {
    const tr = { isoCountryCode: 'TR', district: 'Muratpaşa', region: 'Erzurum' };
    expect(yerAdi({ ...tr, subregion: 'Yakutiye', city: null })).toEqual({ il: 'Erzurum', ilce: 'Yakutiye' });
    expect(yerAdi({ ...tr, subregion: null, city: 'Yakutiye' })).toEqual({ il: 'Erzurum', ilce: 'Yakutiye' });
    expect(yerAdi({ ...tr, subregion: 'Erzurum', city: 'Erzurum' })).toEqual({ il: 'Erzurum', ilce: 'Muratpaşa' });
    expect(yerAdi({ isoCountryCode: 'TR' })).toEqual({ il: '', ilce: '' });
});

it('öbür ülkelerde semt ve şehir gösterilir', () => {
    expect(yerAdi({ isoCountryCode: 'DE', district: 'Kreuzberg', city: 'Berlin', region: 'Berlin' })).toEqual({ il: 'Berlin', ilce: 'Kreuzberg' });
    expect(yerAdi({ subregion: 'Üsküdar', region: 'İstanbul' })).toEqual({ il: 'İstanbul', ilce: 'Üsküdar' });
});

/** Rekât sayma denemesi: bayrak yokken mağaza derlemesinde Sağlık izninin izi bile olmaz. */
const eklenti = require('../withRekatDenemesi');
const saat = require('../withNamazSaat');

const kosulla = (deger: string | undefined, fn: () => void) => {
    const once = process.env.NAMAZ_IOS_REKAT_DENEME;
    if (deger === undefined) delete process.env.NAMAZ_IOS_REKAT_DENEME;
    else process.env.NAMAZ_IOS_REKAT_DENEME = deger;
    try {
        fn();
    } finally {
        if (once === undefined) delete process.env.NAMAZ_IOS_REKAT_DENEME;
        else process.env.NAMAZ_IOS_REKAT_DENEME = once;
    }
};

it('kapalıyken yapılandırmaya ve saatin Info.plist dosyasına dokunmaz', () =>
    kosulla(undefined, () => {
        const c = { ios: {} };
        expect(eklenti(c)).toBe(c);
        expect(c).toEqual({ ios: {} });
        expect(saat.saatInfoPlist('1.0.0', '1', 'com.ornek')).not.toMatch(/workout|Health/);
    }));

it('açıkken saat arka planda ölçebilir ve Sağlık açıklaması yazılır', () =>
    kosulla('1', () => {
        expect(eklenti({ ios: {} }).extra.rekatDenemesi).toBe(true);
        const p = saat.saatInfoPlist('1.0.0', '1', 'com.ornek');
        expect(p).toContain('<string>alarm</string>\n    <string>workout-processing</string>\n  </array>');
        expect(p).toContain('<key>NSHealthShareUsageDescription</key>');
        const c = saat.easHedefleriniBildir({}, 'com.ornek');
        expect(c.extra.eas.build.experimental.ios.appExtensions[0].entitlements['com.apple.developer.healthkit']).toBe(true);
    }));

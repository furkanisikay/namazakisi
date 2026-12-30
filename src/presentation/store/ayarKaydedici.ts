import { createAction, type Dispatch } from '@reduxjs/toolkit';

/**
 * Ayar yazımlarını sıraya koyar ve disk yazılır yazılmaz store'a yansıtır.
 *
 * Thunk'lar kaydettikten sonra saniyelerce yeniden planlama bekler; store yalnız
 * `fulfilled`'da yenilenseydi bu arada gelen ikinci değişiklik eski ayarın üstüne kurulur,
 * ilkini diskten silerdi. `yaz` tabanı `getState()`'ten İÇERİDE okumalı ve yazamazsa fırlatmalı.
 */
export function ayarKaydedici<A>(dilim: string) {
    const kaydedildi = createAction(`${dilim}/kaydedildi`, (ayarlar: A) => ({ payload: ayarlar }));
    let sira: Promise<unknown> = Promise.resolve();
    const kaydet = (dispatch: Dispatch, yaz: () => Promise<A>): Promise<A> => {
        const is = sira.then(async () => {
            const yeni = await yaz();
            dispatch(kaydedildi(yeni));
            return yeni;
        });
        sira = is.catch(() => undefined);
        return is;
    };
    return { kaydedildi, kaydet };
}

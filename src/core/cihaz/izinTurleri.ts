/**
 * Açıklama kartı çıkan izinler. `cami` ve `yol` aynı izni ("her zaman" konum), `kible` ve `qr`
 * aynı izni (kamera) ister; kartları farklıdır.
 */
export type IzinTuru =
    | 'bildirim'
    | 'konum'
    | 'cami'
    | 'yol'
    | 'dnd'
    | 'kible'
    | 'qr'
    | 'yerelAg'
    | 'takvim'
    // Aynı izin, başka iş: vakitleri takvime yazar; `takvim` toplantıları okur.
    | 'takvimEkle'
    | 'alarm'
    | 'tamEkran'
    | 'sayac';

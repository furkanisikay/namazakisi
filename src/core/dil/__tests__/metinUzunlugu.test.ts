/**
 * Ekran metni kısa kalır: ayar ve hatırlatma ekranlarında paragraf yerine kısa kural
 * cümlesi, çip ya da yerinde önizleme kullanılır. Uzun metin yalnız rıza, gizlilik ve
 * "Neler Yeni" ayrıntısı gibi bilerek tam yazılan yerlerde durur (aşağıdaki liste).
 * Yeni bir uzun metin gerekiyorsa önce görselle ya da katmanla anlatmayı deneyin.
 */
import { tr } from '../sozluk/tr';

const SINIR = 240;

/** Bilerek uzun bırakılan metinler (yol → neden). */
const IZINLI = new Set<string>([
    'takvim.riza.maddeler.ad', // rıza: adın nerelerde görünebileceği eksiksiz söylenmeli
    'kaza.hesap.gocmisUyari', // geri dönmeyen değişiklik öncesi uyarı
    'nowBar.tani.samsungIpucu', // başka uygulamada izlenecek yol
    'nowBar.sayfa.iosSinir', // sistem sınırı: sessiz sapma bırakılmaz
    'yedekleme.esitleme.nasilMetin', // şifreleme ve kurtarılamazlık sözü
    'yedekleme.akis.unuttumAciklama', // geri dönmeyen silme öncesi açıklama
    'saat.ayarlar.anonsNotu', // saatin neden susabileceği
    'hatirlatma.bileklik.adimlar.2', // başka uygulamada izlenecek adım
    'hatirlatma.sinir.eklemeGovde', // bildirim sınırı aşımı uyarısı
    'rehber.sayfa.anlam.hacet', // okunan duanın anlamı: kısaltılırsa söylenen söz eksik kalır
    'rehber.sayfa.anlam.istihare', // aynı neden
    'rehber.sayfa.anlam.munciye', // aynı neden
]);

function uzunlar(dugum: unknown, yol: string, cikti: string[]): void {
    if (typeof dugum === 'string') {
        if (dugum.length > SINIR && !IZINLI.has(yol)) cikti.push(`${yol} (${dugum.length})`);
        return;
    }
    if (dugum && typeof dugum === 'object') {
        for (const [k, v] of Object.entries(dugum)) uzunlar(v, yol ? `${yol}.${k}` : k, cikti);
    }
}

describe('ekran metni uzunluğu', () => {
    it(`Türkçe sözlükte ${SINIR} karakteri aşan yeni metin yok`, () => {
        const cikti: string[] = [];
        uzunlar(tr, '', cikti);
        expect(cikti).toEqual([]);
    });
});

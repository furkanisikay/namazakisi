/**
 * Play'de bir edit kaydedilince ayni uygulamanin acik butun edit'leri silinir: telefon ve saat
 * paketi ayni anda yuklenirse sonra kalan "This Edit has been deleted" ya da "This edit has
 * expired" ile duser. Is yeni edit'le
 * bastan denenir; baska hata oldugu gibi firlatilir.
 */
const EDIT_SILINDI = /edit has (been deleted|expired)/i;

async function editSilinirseYenile(is, { deneme = 3, bekleMs = 20000 } = {}) {
    for (let i = 1; ; i++) {
        try {
            return await is();
        } catch (e) {
            if (i >= deneme || !EDIT_SILINDI.test(String(e && e.message))) throw e;
            console.log('Play edit\'i baska bir yukleme sildi, yeniden deneniyor (' + (i + 1) + '/' + deneme + ')');
            await new Promise((r) => setTimeout(r, bekleMs));
        }
    }
}

module.exports = { editSilinirseYenile };

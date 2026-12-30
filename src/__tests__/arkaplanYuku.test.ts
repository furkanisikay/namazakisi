/**
 * NÖBETÇİ: arka plan uyanışı ekranları YÜKLEMEZ.
 *
 * Android 15 dk görevi, bildirimdeki "Kıldım", bölge çıkışı ve saat işlerinin her birinde
 * `index.ts`'i yeni bir JS bağlamında çalıştırır. Metro statik `import`'ları baştan
 * değerlendirir: `App` buraya statik bağlanırsa her uyanış bütün ekranları kurar (ölçüm:
 * docs/ajan/android-native.md). Görev tanımları (`defineTask`) ise tersine STATİK kalmalı.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';

const KOK = path.resolve(__dirname, '../..');

function statikBagimliliklar(dosya: string): string[] {
    const kaynak = ts.createSourceFile(dosya, fs.readFileSync(dosya, 'utf8'), ts.ScriptTarget.Latest, false);
    return kaynak.statements.flatMap((s) => {
        if (!ts.isImportDeclaration(s) && !ts.isExportDeclaration(s)) return [];
        if (!s.moduleSpecifier || !ts.isStringLiteral(s.moduleSpecifier)) return [];
        if (ts.isExportDeclaration(s) ? s.isTypeOnly : s.importClause?.isTypeOnly) return [];
        const adlar = ts.isImportDeclaration(s) ? s.importClause?.namedBindings : s.exportClause;
        const tekBasinaTip =
            !(ts.isImportDeclaration(s) && s.importClause?.name) &&
            !!adlar &&
            (ts.isNamedImports(adlar) || ts.isNamedExports(adlar)) &&
            adlar.elements.length > 0 &&
            [...adlar.elements].every((e) => e.isTypeOnly);
        return tekBasinaTip ? [] : [s.moduleSpecifier.text];
    });
}

function coz(kaynak: string, istek: string): string | null {
    if (!istek.startsWith('.')) return null;
    const taban = path.resolve(path.dirname(kaynak), istek);
    const aday = ['.ts', '.tsx', '/index.ts', '/index.tsx', ''].map((u) => taban + u);
    return aday.find((a) => /\.tsx?$/.test(a) && fs.existsSync(a)) ?? null;
}

function arkaplanGrafi(): Set<string> {
    const gorulen = new Set<string>();
    const kuyruk = [path.join(KOK, 'index.ts')];
    while (kuyruk.length > 0) {
        const dosya = kuyruk.pop()!;
        const ad = path.relative(KOK, dosya).split(path.sep).join('/');
        if (gorulen.has(ad)) continue;
        gorulen.add(ad);
        for (const istek of statikBagimliliklar(dosya)) {
            const hedef = coz(dosya, istek);
            if (hedef) kuyruk.push(hedef);
        }
    }
    return gorulen;
}

describe('arka plan yükü (index.ts statik bağımlılıkları)', () => {
    const graf = arkaplanGrafi();

    it('App, ekranlar ve gezinme statik yüklenmez', () => {
        const agir = [...graf].filter((d) => /^(App\.tsx|src\/(presentation|navigation)\/)/.test(d));
        expect(agir).toEqual([]);
    });

    it('arka plan görevlerini tanımlayan dosyalar statik yüklenir', () => {
        const tanimlayanlar = fs
            .readdirSync(path.join(KOK, 'src/domain/services'))
            .filter((d) => d.endsWith('.ts'))
            .map((d) => `src/domain/services/${d}`)
            .filter((d) => /TaskManager\.defineTask\(/.test(fs.readFileSync(path.join(KOK, d), 'utf8')));
        expect(tanimlayanlar.length).toBeGreaterThan(0);
        expect(tanimlayanlar.filter((d) => !graf.has(d))).toEqual([]);
    });

    it('ayet mealleri tablosu (bütün diller) uyanışta yüklenmez', () => {
        expect(graf.has('src/core/icerik/nassDili.ts')).toBe(true);
        expect(graf.has('src/core/data/ayetMealleri.ts')).toBe(false);
    });

    it('ülke adları tablosu (78 dil) açılışta yüklenmez', () => {
        expect(statikBagimliliklar(path.join(KOK, 'src/core/konum/ulkeAdlari.ts'))).not.toContain('./ulkeAdlariVerisi');
    });
});

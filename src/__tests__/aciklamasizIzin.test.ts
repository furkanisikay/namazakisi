/**
 * Açıklamasız izin nöbetçisi: telefonun izin penceresi hiçbir yerde birdenbire açılmaz. Pencereyi
 * açan her çağrı aşağıdaki listede, açıklamasıyla durur. Yeni bir yer eklediyseniz listeye
 * yazmayın: telefonda `izinAl(tur)` kullanın (`src/presentation/components/izin`).
 */
import * as fs from 'fs';
import * as path from 'path';

const KOK = path.join(__dirname, '..', '..');
const DIZINLER = ['src', 'modules', 'android/app/src', 'wear/app/src', 'tv/app/src', 'targets', 'plugins'];
const DESEN =
    /request\w*Permissions?(?:Async)?\s*\(|(?<!shouldShow)RequestPermission|RequestMultiplePermissions|\brequest\w*Authorization\b|requestFullAccess|requestWriteOnlyAccess|requestAccess\(|alarmKitIzniIste\(|PermissionsAndroid|use\w+Permissions\(/g;

/** dosya → [çağrı sayısı, pencereden önce kişinin gördüğü]. */
const ACIKLAMALI: Record<string, [number, string]> = {
    'src/domain/services/IzinServisi.ts': [7, 'açıklama kartı (`izinAl`)'],
    'src/presentation/screens/KurulumSihirbaziSayfasi.tsx': [2, 'kurulumun konum ve haber ekranları'],
    'src/presentation/screens/KibleSayfasi/KameraGorunumu.tsx': [1, 'yalnız okur; isteyen `izinAl("kible")`'],
    'modules/expo-muhafiz-alarmkit/src/index.ts': [1, 'köprü; çağıran `IzinServisi`'],
    'targets/muhafiz-alarmkit/NamazAlarmPlanlayici.swift': [1, 'aynı köprünün arkası'],
    'targets/saat/SaatHatirlatici.swift': [1, 'saatin açıklama ekranı (`AnaEkran.izinIcerigi`)'],
    // İkisi yalnız deneme derlemesinde (NAMAZ_KILITLI_SAYIM, NAMAZ_SAAT_REKAT); mağazaya açılmadan açıklama ister.
    'modules/expo-siri-kisayollari/ios/RekatTelefon.swift': [1, 'mağazadaki uygulamada yok'],
    'targets/saat/RekatEkrani.swift': [1, 'mağazadaki uygulamada yok'],
    'wear/app/src/main/java/com/furkanisikay/namazakisi/saat/ui/AnaAktivite.kt': [1, 'saatin açıklama ekranı (`Katman.Izin`)'],
    'tv/app/src/main/java/com/furkanisikay/namazakisi/tv/ui/IlkAcilisEkrani.kt': [1, 'televizyonun açıklama ekranı (`Adim.Izin`)'],
};

function dosyalar(dizin: string): string[] {
    return fs.readdirSync(dizin, { withFileTypes: true }).flatMap((e) => {
        const yol = path.join(dizin, e.name);
        if (e.isDirectory()) return ['node_modules', 'build', '__tests__', 'test', 'androidTest', 'Pods'].includes(e.name) ? [] : dosyalar(yol);
        return /\.(tsx?|kt|java|swift|m|mm)$/.test(e.name) && !/\.(test|d)\./.test(e.name) ? [yol] : [];
    });
}

const yorumsuz = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

it('izin penceresi yalnız açıklaması olan yerlerden açılır (telefon, saat, televizyon)', () => {
    const bulunan: Record<string, number> = {};
    for (const yol of [path.join(KOK, 'App.tsx'), ...DIZINLER.flatMap((d) => dosyalar(path.join(KOK, d)))]) {
        const n = yorumsuz(fs.readFileSync(yol, 'utf8')).match(DESEN)?.length ?? 0;
        if (n) bulunan[path.relative(KOK, yol).split(path.sep).join('/')] = n;
    }
    expect(bulunan).toEqual(Object.fromEntries(Object.entries(ACIKLAMALI).map(([d, [n]]) => [d, n])));
});

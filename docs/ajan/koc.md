# Koç: izler ve özellik önerileri

Koç, vaktin neden kaçtığını kişiye sormaz; uygulamanın kendi izlerinden çıkarır. Kurallar `src/core/kildim/kildimIzi.ts`, depo `src/data/local/LocalKildimIziServisi.ts`.

- **İz ayrı defterdedir, `namaz_gun_*` kaydına YAZILMAZ:** o kayıt yedeklenir, eşitlenir ve her değeri `boolean` sayılır. İzler son 90 günü tutar, telefondan çıkmaz (yedek, eşitleme, tanı raporu yok).
- **Kıldım izi (`KILDIM_IZI`):** `{tarih: {vakit: {an, kaynak}}}`, yalnız kılınmadı → kılındı geçişinde yazılır; cemaat değişimi ilk anı ezmez, geri alınca silinir. Tek yazıcı `localNamazDurumunuGuncelle` / `localTumNamazlariGuncelle`. Yeni bir işaretleme yolu eklerken `kaynak` ver; vermezsen `uygulama` yazılır. Nöbetçi: `LocalNamazServisi.test.ts > işaretleme izi`.
- **Defter ortaktır:** kişinin alıştığı namaz saatine bakan her iş (koç, rekât sayma) `kildimIzleriniOku`'dan okur, ikinci bir defter açmaz. Yeni işaretleyici kendi `kaynak` adını yazar; Android kuyruğundan geçiyorsa adı `KILDIM_KAYNAKLARI` üçlü ikizine ekle.
- **An, basış anıdır:** kuyruk dakikalar sonra boşalabildiği için öğe `ms` taşır (Android `KildimKuyruguKurallari`, iPhone `SiriDeposu`); geç işaret kararı da ona göre verilir. Güncelleme öncesi öğede `ms` 0'dır, o zaman işleme anı kullanılır.
- **Gerçek alarmdaki Kıldım `alarm`, bildirimdeki `bildirim` kaynağıdır:** alarmın işe yarayıp yaramadığı buradan okunur.
- **`toplu`, `dun`, `kaza` işaretleri ve vakit çıktıktan sonraki anlar öğrenmeye girmez:** işaretin anı namazın anı değildir. İşaretsiz vakit "kılınmamış" demek değildir.
- **Hatırlatma izi (`HATIRLATMA_IZI`):** `ilk` = ilk hatırlatmanın geliş anı, `son` = hatırlatmanın bildirim merkezinde son görüldüğü an. Örneklemedir (15 dk görevi, öne geliş, işaretleme): `son` eskiyse bildirim kaldırılmıştır, vaktin çıkışına yakınsa duruyordur. iPhone'da arka plan görevi seyrek koştuğundan örnek azdır; iz yoksa hüküm verme. `Notification.date` iPhone'da saniye, Android'de milisaniyedir.

## Özellik önerileri

Koç, kaçan vaktin olası sebebine göre açılmamış bir özelliği önerir. Karar `src/core/koc/oneriler.ts` (`kocOnerisiSec`), geçmiş okuması `gecmis.ts`, ret ve tekrar kuralları `oneriHafizasi.ts`, bildirim `KocOneriServisi`, pencere `KocPenceresi`.

- **Yüzey ikidir:** doğru anda tek bildirim ya da Ayarlar'daki duyuru kartının yerinde "Size göre" kartı. Ana ekrana hiçbir şey eklenmez.
- **Sıklık:** haftada en çok bir öneri bildirimi; ilk 14 gün sessiz; "Gerek yok" 30 gün, ikincisi kalıcı. Özel günde, gece sessizliğinde ve namazda gelmez. Açık ya da telefonda olmayan özellik önerilmez.
- **Metin sebebi kesinmiş gibi söylemez:** işaretsiz vakit "kılmadın" demek değildir; öneri cümlesi yalnız sunulan kolaylığı anlatır.
- **`kildimDugmesi` bildirimi pencere açmaz:** kendisi gerçek bir Kıldım bildirimidir (`tip: 'gunSonu'`, muhafız kategorisi), öğretilen hareket orada denenir. Kimliği vaktin kimliğidir (`muhafiz_<gün>_vakit_ogle_koc`): native Kıldım vakti `data`'dan değil kimlikten okur, başka kimlikte düğme işaretler ama bildirim ekranda kalır.
- **Kapatınca pencere açık kalır:** aynı anda sökülürse planlayıcı yeni matrisi görmez ve eski plan çalar. Pencere ayarlar okunmadan çizilmez, yoksa varsayılan matris kişinin ayarını ezer. Nöbetçi: `KocPenceresi.test.tsx`.
- **Sesli okuma yalnız kaçan vaktin ikinci açık adımında açılır**, kapatınca iz bırakmaz. Öne alma bütün günlerde geçerlidir; yalnız hafta içi ayarı yoktur.
- **Ana ekran kutusu:** Android'de `namazWidgetiniSabitle` sistemin ekleme penceresini açar; iPhone uygulamadan kutu eklemeye izin vermediği için yolu kısa bildirim anlatır.
- **Pil kısıtı ayrı öneri değildir:** Ayarlar'daki kurulum sağlığı kartı düzeltme düğmesiyle gösterir.
- **Kareler:** Android `akis_filtresi='^38-koc'` (tohumlar `koc*`, hazırlık `koc-ani`: saat önümüzdeki pazar 08.30'a, sonra bildirimin kendi anına alınır); iPhone turunda `koc onerileri` bölümü (İstanbul'da 06.00'dan sonraya denk gelmeli; iş başladıktan ~70 dk sonra koşar). Tohumun öneriyi gerçekten ürettiğinin nöbetçisi: `ozellikTohumu.test.ts > koçun önerileri`.

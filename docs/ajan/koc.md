# Koç: izler ve özellik önerileri

Koç, vaktin neden kaçtığını kişiye sormaz; uygulamanın kendi izlerinden çıkarır. Kurallar `src/core/kildim/kildimIzi.ts`, depo `src/data/local/LocalKildimIziServisi.ts`.

- **İz ayrı defterdedir, `namaz_gun_*` kaydına YAZILMAZ:** o kayıt yedeklenir, eşitlenir ve her değeri `boolean` sayılır. İzler son 90 günü tutar, telefondan çıkmaz (yedek, eşitleme, tanı raporu yok).
- **Kıldım izi (`KILDIM_IZI`):** `{tarih: {vakit: {an, kaynak}}}`, yalnız kılınmadı → kılındı geçişinde yazılır; cemaat değişimi ilk anı ezmez, geri alınca silinir. Tek yazıcı `localNamazDurumunuGuncelle` / `localTumNamazlariGuncelle`. Yeni bir işaretleme yolu eklerken `kaynak` ver; vermezsen `uygulama` yazılır. Nöbetçi: `LocalNamazServisi.test.ts > işaretleme izi`.
- **Defter ortaktır:** kişinin alıştığı namaz saatine bakan her iş (koç, rekât sayma) `kildimIzleriniOku`'dan okur, ikinci bir defter açmaz. Yeni işaretleyici kendi `kaynak` adını yazar; Android kuyruğundan geçiyorsa adı `KILDIM_KAYNAKLARI` üçlü ikizine ekle.
- **An, basış anıdır:** kuyruk dakikalar sonra boşalabildiği için öğe `ms` taşır (Android `KildimKuyruguKurallari`, iPhone `SiriDeposu`); geç işaret kararı da ona göre verilir. Güncelleme öncesi öğede `ms` 0'dır, o zaman işleme anı kullanılır.
- **Gerçek alarmdaki Kıldım `alarm`, bildirimdeki `bildirim` kaynağıdır:** alarmın işe yarayıp yaramadığı buradan okunur.
- **`toplu`, `dun`, `kaza` işaretleri ve vakit çıktıktan sonraki anlar öğrenmeye girmez:** işaretin anı namazın anı değildir. İşaretsiz vakit "kılınmamış" demek değildir.
- **Hiç işaretlemeyene Hafif düzey önerilir (`hafifDuzey`), düzey kendiliğinden İNMEZ:** üç tam gün ve bugün boş, pencereden eski bir hatırlatma izi var, düzey hazır Normal/Yoğun. İz şartı yeni kurulumu ayırır. Sesli okuma önerisinden önce gelir: hiç basmayana daha çok ses önerilmez.
- **Hatırlatma izi (`HATIRLATMA_IZI`):** `ilk` = ilk hatırlatmanın geliş anı, `son` = hatırlatmanın bildirim merkezinde son görüldüğü an. Örneklemedir (15 dk görevi, öne geliş, işaretleme): `son` eskiyse bildirim kaldırılmıştır, vaktin çıkışına yakınsa duruyordur. iPhone'da arka plan görevi seyrek koştuğundan örnek azdır; iz yoksa hüküm verme. `Notification.date` iPhone'da saniye, Android'de milisaniyedir.

## Özellik önerileri

Koç, kaçan vaktin olası sebebine göre açılmamış bir özelliği önerir. Karar `src/core/koc/oneriler.ts` (`kocOnerisiSec`), geçmiş okuması `gecmis.ts`, ret ve tekrar kuralları `oneriHafizasi.ts`, bildirim `KocOneriServisi`, pencere `KocPenceresi`.

- **Yüzey ikidir:** doğru anda tek bildirim ya da Ayarlar'daki duyuru kartının yerinde "Size göre" kartı. Ana ekrana hiçbir şey eklenmez.
- **Sıklık:** haftada en çok bir öneri bildirimi; ilk 14 gün sessiz; "Gerek yok" 30 gün, ikincisi kalıcı. Özel günde, gece sessizliğinde ve namazda gelmez. Açık ya da telefonda olmayan özellik önerilmez.
- **Alışılan saat tek yerden okunur (`aliskanlik.ts`, SAF):** son 14 günde en az 5 kayıt, orta %60'ı 20 dakikaya sığmalı; ya günün saati ya vaktin girişine uzaklık, hangisi daha az oynuyorsa. Dağınıksa alışkanlık yoktur, tahmin yürütülmez. Basış namazdan sonradır, bu yüzden an 10 dk geri alınır (`namazAni`).
- **Mevsim önerileri:** `gunKisaliyor` pazar 20.30'da, vaktin sonu alışılan saatin önüne bir hafta içinde geçecekse; `bayramSonrasi` Ramazan Bayramı'nın son akşamı (`bitenRamazan`), Ramazan'da sabahları dolu, öncesinde boş olana; `erkenYatsi` 30 gecede erken kılınan gecelerin sabahı en az 40 puan daha doluysa (iki kümede de en az 5 gece). Eşik saat ortancanın hemen üstündeki yarım saattir; hiç işaretsiz ertesi gün ölçüye girmez.
- **Bildirimin sayıları `data.ek`'te taşınır:** pencere bildirimde yazan günü ve saati yeniden hesaplamaz.
- **Metin sebebi kesinmiş gibi söylemez:** işaretsiz vakit "kılmadın" demek değildir; öneri cümlesi yalnız sunulan kolaylığı anlatır.
- **`kildimDugmesi` bildirimi pencere açmaz:** kendisi gerçek bir Kıldım bildirimidir (`tip: 'gunSonu'`, muhafız kategorisi), öğretilen hareket orada denenir. Kimliği vaktin kimliğidir (`muhafiz_<gün>_vakit_ogle_koc`): native Kıldım vakti `data`'dan değil kimlikten okur, başka kimlikte düğme işaretler ama bildirim ekranda kalır.
- **Pencere resminin boyu elle hesaplanır:** `aspectRatio` + `maxHeight` birlikte verilirse geniş telefonda en de daralır ve resim düğmeden kısa kalır. Nöbetçi: `KocPenceresi.test.tsx`.
- **Öneri kabul edilince kişinin kapalı duran düzeni ezilmez:** erken yatsı (`yatsiyiErkeneAl`) yalnız saati ve yatağa en yakın adımı değiştirir; tek adımlık hazır düzen yalnız ayara hiç dokunmamış kişiye yazılır. "Geri alın" pencere kapanınca yoktur. Nöbetçi: `KocPenceresi.test.tsx`.
- **Kapatınca pencere açık kalır:** aynı anda sökülürse planlayıcı yeni matrisi görmez ve eski plan çalar. Pencere ayarlar okunmadan çizilmez, yoksa varsayılan matris kişinin ayarını ezer. Nöbetçi: `KocPenceresi.test.tsx`.
- **Sesli okuma yalnız kaçan vaktin ikinci açık adımında açılır**, kapatınca iz bırakmaz. Öne alma bütün günlerde geçerlidir; yalnız hafta içi ayarı yoktur.
- **Ana ekran kutusu:** Android'de `namazWidgetiniSabitle` sistemin ekleme penceresini açar; iPhone uygulamadan kutu eklemeye izin vermediği için yolu kısa bildirim anlatır.
- **Pil kısıtı ayrı öneri değildir:** Ayarlar'daki kurulum sağlığı kartı düzeltme düğmesiyle gösterir.
- **"Öne alın" `hatirlatmayiOneAl`dan geçer**, çıplak `vaktinYonunuDegistir` değil: o, az adımlı vakitte tablonun son adımlarını verir ve ilk hatırlatma girişten 40-120 dk sonra kalır. Pencere saatleri `siradakiPlan`la planlayıcıdan okur.
- **Kare tohumunun öneri günü `kocGunu(varyant)`dan gelir**; cihaz saati de oradan kurulur, hatta tarih yazma. Yoklamanın anı `kocYoklamaAni()`dır (`koc_onerileri.planli`'da yoktur).
- **Kareler:** Android `akis_filtresi='^38-koc'` (tohumlar `koc*`, hazırlık `koc-ani`: saat öneri gününün 08.30'una, sonra bildirimin kendi anına alınır); iPhone turunda `koc onerileri` bölümü (İstanbul'da 06.00'dan sonraya denk gelmeli; iş başladıktan ~70 dk sonra koşar). Tohumun öneriyi gerçekten ürettiğinin nöbetçisi: `ozellikTohumu.test.ts > koçun önerileri`.

## Yoklama

Alışılan saat işaretsiz geçerse o vaktin İLK hatırlatması öne gelir ve "Genelde 13:40 gibi kılıyorsun" der. Kural `core/koc/yoklama.ts` (an) ve `core/muhafiz/yoklama.ts` (plana uygulama), okuma `LocalYoklamaOkuyucu`.

- **Öneri değildir, haftalık sınıra girmez; bildirim sayısını artırmaz:** ilk hatırlatmanın yerine geçer. Son hatırlatma olduğu gibi kalır.
- **Plan parmak izine girer** (`planParmakIzi`): alışılan saat değişince plan yeniden kurulur.
- **Ön plan servisi de aynı anı bilir:** uygulama açıkken ekran, yeri değişen hatırlatmanın eski anında susar.
- **Yatsıda kalan süre yazılmaz:** vakit imsaka kadar sürdüğü için sayı gevşetir.
- **Saat (Wear) yoklamayı bilmez:** kendi planını kurar, ilk hatırlatma orada eski anında gelir.
- Anahtar Hatırlatmalar sayfasında "Alıştığım saat geçerse" (`muhafiz.yoklama`, yazılmamış = açık). Her vakitte tek hatırlatma varsa (Hafif) satır görünmez: son hatırlatmanın yeri değişmediği için yoklama orada işlemez (`yoklamaIslerMi`).

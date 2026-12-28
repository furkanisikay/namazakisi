# Koç izleri

Koç, vaktin neden kaçtığını kişiye sormaz; uygulamanın kendi izlerinden çıkarır. Kurallar `src/core/kildim/kildimIzi.ts`, depo `src/data/local/LocalKildimIziServisi.ts`.

- **İz ayrı defterdedir, `namaz_gun_*` kaydına YAZILMAZ:** o kayıt yedeklenir, eşitlenir ve her değeri `boolean` sayılır. İzler son 90 günü tutar, telefondan çıkmaz (yedek, eşitleme, tanı raporu yok).
- **Kıldım izi (`KILDIM_IZI`):** `{tarih: {vakit: {an, kaynak}}}`, yalnız kılınmadı → kılındı geçişinde yazılır; cemaat değişimi ilk anı ezmez, geri alınca silinir. Tek yazıcı `localNamazDurumunuGuncelle` / `localTumNamazlariGuncelle`. Yeni bir işaretleme yolu eklerken `kaynak` ver; vermezsen `uygulama` yazılır. Nöbetçi: `LocalNamazServisi.test.ts > işaretleme izi`.
- **Defter ortaktır:** kişinin alıştığı namaz saatine bakan her iş (koç, rekât sayma) `kildimIzleriniOku`'dan okur, ikinci bir defter açmaz. Yeni işaretleyici kendi `kaynak` adını yazar; Android kuyruğundan geçiyorsa adı `KILDIM_KAYNAKLARI` üçlü ikizine ekle.
- **An, basış anıdır:** kuyruk dakikalar sonra boşalabildiği için öğe `ms` taşır (Android `KildimKuyruguKurallari`, iPhone `SiriDeposu`); geç işaret kararı da ona göre verilir. Güncelleme öncesi öğede `ms` 0'dır, o zaman işleme anı kullanılır.
- **Gerçek alarmdaki Kıldım `alarm`, bildirimdeki `bildirim` kaynağıdır:** alarmın işe yarayıp yaramadığı buradan okunur.
- **`toplu`, `dun`, `kaza` işaretleri ve vakit çıktıktan sonraki anlar öğrenmeye girmez:** işaretin anı namazın anı değildir. İşaretsiz vakit "kılınmamış" demek değildir.
- **Hatırlatma izi (`HATIRLATMA_IZI`):** `ilk` = ilk hatırlatmanın geliş anı, `son` = hatırlatmanın bildirim merkezinde son görüldüğü an. Örneklemedir (15 dk görevi, öne geliş, işaretleme): `son` eskiyse bildirim kaldırılmıştır, vaktin çıkışına yakınsa duruyordur. iPhone'da arka plan görevi seyrek koştuğundan örnek azdır; iz yoksa hüküm verme. `Notification.date` iPhone'da saniye, Android'de milisaniyedir.

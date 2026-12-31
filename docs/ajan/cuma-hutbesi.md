# Cuma hutbesi

Ne zaman okunur: `src/core/hutbe`, `HutbeServisi`, `HutbeSesServisi`, `CumaHutbesiSayfasi`, `HutbeMetniSayfasi`, `scripts/hutbe`, `hutbe.yml` ya da native `HutbeTelefonu` koduna dokunuyorsan.

## Veri
- **Tek kaynak Diyanet; metne ve sözlere bizden cümle GİRMEZ.** `scripts/hutbe/hutbe_uret.py` hutbe listesini ve belgeyi okur, `hutbe-verisi` dalına `tr.json` / `en.json` yazar; uygulama jsDelivr'dan okur. Betik özdeki her sözün hutbede harfi harfine geçtiğini denetler (`denetle`).
- **Öz kendiliğinden yayımlanır, haftalık insan onayı YOK (sahip kararı, 2027-01-01).** Bu yüzden seçim dar tutulur (`aday_oz`): ayet ve hadiste önce hutbenin kapanışında okunan söz alınır; bağlamından ayrılınca yanlış anlaşılan (`UYGUNSUZ`) ve hutbede Peygamberimize ait olduğu yazmayan söz atlanır; öğüt cümlesi ve soru yalnız tek başına anlaşılıyorsa girer (`OGUT`, `YASLANAN`). Emin olunamayan atlanır, sözsüz ve sorusuz hafta normaldir. Kuralı değiştirince Diyanet'in listesindeki bütün hutbelerde (30 hafta × 2 dil) sonucu OKU: her hutbede en az bir ayet ya da hadis kalmalı.
- **Yayındaki sözü düzeltmek:** veri dalındaki `oz` düzenlenir, sonraki turlar korur (silinirse yeniden seçilir). Uygulama elindeki haftaya da günde bir bakar; düzeltme ve `KAPALI` o yüzden aynı hafta ulaşır.
- **Hak sahibi itiraz ederse:** veri dalına `KAPALI` adlı dosya konur ve iş akışı elle çalıştırılır; uygulamalar bir sonraki okumada tam metni ve sesi siler, kaynak bağlantısı kalır.
- Belge tasarımı değişirse iş akışı kırmızı olur, eski veri durur; uygulama "Bu haftanınki henüz gelmedi" der.

## Uygulama
- **İnternet yalnız indirmede:** birikim `HUTBE_ARSIVI_<dil>` anahtarındadır (yedeklenmez, yeniden iner). `hutbeyiTazele` hiç fırlatmaz ve 8 saniyede vazgeçer; açılışta bildirim planının `Promise.all`'ına KOYMA (takılan ağ planlamayı bekletir), planlamadan sonra beklemeden çağrılır ve bitince cuma hatırlatmaları yeniden kurulur.
- **Türkiye dışında kapalı gelir** (`hutbeAcikMi`): başka ülkede cami kendi hutbesini okur. Kişi Cuma sayfasından açar.
- **Ana sayfada yeri YOK (sahip kararı).** Girişler: cuma hatırlatması (konu satırı + dokunma), haftanın sorusu, Hatırlatmalar > Cuma, Ayarlar araması.
- Hutbe okunurken (öğle -5…+30 dk) sayfa metni değil dinleme çağrısını gösterir; "Yine de okuyun" açık kalır.
- **"Hutbe dinlemek farzdır" YAZMA:** hutbe cumanın farzıdır; dinlemek Hanefî, Mâlikî ve Hanbelî'de vacip, Şâfiî'de sünnettir (Diyanet İlmî Dergi 60/2, 2024, s. 535-536). Ekrandaki söz Diyanet'in 15.11.2024 hutbesinden birebirdir.

## Hutbede telefon hatırlatması (Android, `HutbeTelefonu.kt`)
- **Telefonuyla oynamayana ASLA gitmez (sahip kararı); emin olunamayan hâl "oynamıyor"dur.** Karar saf `cekirdek/HutbeTelefonKarari.kt`: ekran açık + kilit açık + görüşme yok + uygulamamız önde değil + cepte değil + telefon kıpırdıyor; dakikalık yoklamalarda 3 dk aralıksız (ekran kapanma süresi uzunsa süre + 1 dk). Nöbetçi `HutbeTelefonKarariTest`.
- Yalnız Camideyim kesin "camide" + cuma ve öğleden 7-22 dk sonra (`hutbeTelefonPencereleri`). Pencereyi ve metni JS yazar (`CamideyimServisi.planlariGonder`), native yalnız saklar.
- Alarm `RTC`'dir (WAKEUP değil): uyuyan telefonu uyandırmaz. `AllowWhileIdle` ise bilerek: arka plandaki uygulamaya algılayıcı verisi yalnız geçici izin listesindeyken gelir.
- Kanal `hutbe_telefon` sessiz ve titreşimsizdir ama önemi yüksektir (ekranda görünsün); hutbe başına bir kez, 10 sn sonra kalkar. Hangi uygulamanın açık olduğunu OKUMA (kullanım erişimi izni ekleme).
- Kıpırtı eşiği gerçek telefonlarda ölçülmedi.
- **iPhone'da yok:** Ekran Süresi API'si Apple onayı ister. Yol: Kısayollar'da "uygulama açılınca" otomasyonu + Namaz odağı koşulu + hutbe vaktini söyleyen App Intent.

## Ses ve özsüz hutbe
- **Ses sayfadan bırakılınca `sustu` mutlaka çağrılır** (`hutbeSesiniBirak`), inerken vazgeçilen çalma `null` döner: aynı sayfa üst üste açılabilir, üstteki kapanınca alttakinin düğmesi "Durdur"da kalırdı. Nöbetçi: `HutbeSesServisi.test.ts`.
- **Hutbe vakti girince ses kesilir**: ses sessiz modda da çalar, camide duyulurdu.
- **Özü olmayan hutbede** kartta metnin ilk beş satırı durur; paylaşma ve soru çıkmaz.

# 3B namaz rehberi

Ne zaman okunur: `NamazRehberiSayfasi`, `assets/rehber/`, `scripts/rehber/` ya da rehberin sesli anlatımına dokunuyorsan.

## Kararlar
- **Bütün arayüz dillerinde görünür, metin sözlükten gelir** (`core/dil/sozluk/<dil>/rehber.ts`): sayfada yazı yoktur, açılışta `metin` ile alır. "Neler Yeni" öğesi de aynı sözlükten beslenir (`sozlukten`). Nöbetçi: `namazRehberi.test.ts` (her dil eksiksiz).
- **Düşük güvenli çeviriler** (ana dili konuşan biri bakmadı, kaynak az): dag, mos, aa, nqo, mdh; orta: ak, ff, ln, rn, lg, rw.
- Cihazda sesi olmayan dillerde ses düğmesi gizlenir (`sesliOkumaSesiYok`).
- **Dinî içerik kaynaklıdır:** Diyanet İlmihali, Hanefî (kılınış, sünnetler, her namazın kendi bölümü). İlmihalde yazmayan ayrıntılar sayfadaki "Kaynaklar ve notlar"da açıkça yazar; bir duruşu, okumayı ya da cümleyi değiştirmeden önce ilmihale bak. İstihâre duasının Arapçası Buhârî 1166'dandır (ilmihal yalnız anlamını verir).
- **Rehber sıradaki namazla açılır** (`SiradakiNamazServisi` → `siradakiNamaz`): kılınmış vakti atlar, cuma günü öğle yerine cuma, bayram sabahı bayram gelir. "Gün" namaz günüdür; konum yoksa sabahla açılır. Kadında cuma öne çıkarılmaz.
- **Arapça okunuş cihaz sesiyle OKUTULMAZ** (telaffuz yanlış çıkar); cihaz sesi yalnız ne yapılacağını söyler. Fâtiha, sûreler ve Âyetü'l-kürsî hafız kaydındandır (Husarî, `cdn.islamic.network`, Al Quran Cloud): uygulamaya konmaz, ilk dinleyişte önbelleğe iner. Sübhâneke, Tahiyyat, kunut gibi dualar için dağıtım izni olan kayıt bulunamadı → **sahip kararı: hoca kaydı gelene kadar yapay ses** (`assets/rehber/ses`, Chatterbox, MIT). Her satır tilaveti harekesiyle yazan bir modelle denetlendi, hoca dinlemedi; sayfa bunu `sesliOkunan` ile açıkça söyler. Bir duanın Arapçası değişirse sesini de yenile. Hoca kaydı gelince aynı adlı dosyayı değiştir, `sesliOkunan`'ı 78 dilde güncelle. Kur'an metni yapay sese OKUTULMAZ: besmele 1:1'den, Rabbenâ âtinâ 2:201'in içinden (`kayitAdresi.ts > BASLANGIC`) çalar.
- Lisans ve atıf: `assets/rehber/LICENSE.md` (hareket kaydı CC BY 4.0, atıf zorunlu).

## Ekran düzeni
- **Seçim yazıyla değil resimle yapılır** (sahip isteği: "her şey dümdüz yazı olsun istemiyorum"): beş vakit güneşin gökteki yolunda (`secim.js > gok`, saatler `simdi.saatler`), öbür namazlar ve konular karo, kılınış üç resimli kart. Yeni seçim eklenirse resmi de gelir.
- **Ekranın iki hâli vardır: başlarken ve kılarken** (`uygulama.js > hazirMi`, `body.sorar`). Başlarken kılınış kartları ve tek büyük "Başla" görünür; Erkek/Kadın yalnız ilk açılışta (`body.ilk`), sonra Ayarlar'dadır. Kılarken okunan metin, duruş resimleri ve oynat kalır; Baş, Eller, Ayaklar mercekleri yalnız durunca çıkar. Ekrana düğme eklemeden önce bu iki hâlden hangisine ait olduğuna, Ayarlar'a ya da namaz listesine girip giremeyeceğine bak.
- **Duruş resimleri kaydırma çubuğudur** (`uygulama.js > film`, `window.rehber.sar`): iğnenin altındaki resim oynayan harekettir, parmakla çekilince kişi o hızda namaz kılar, bırakınca bir duruşa oturur. Oynarken çekilirse oradan sürer. Önceki ve Sonraki düğmesinin işini bu görür. Nasıl çalıştığı ilk oynatmada bir kez söylenir (`RehberTercihi.film`).
- **Kılınış kartları niyet adımında okuma alanının başındadır** (`body.sorar`), sonra rekât düğmesinden açılır. Sünnet, Farz ve Tesbihat namaz listesinin tepesindedir. Geç yetişene tek soru sorulur: hangi rekâtta yetişti; kendi başına kılacakları aynı satırda görünür.
- **"Yanıldım" her adımda oynat düğmesinin yanındadır** (niyet ve cenaze dışında). Önce bulunulan duruşta olabilecek yanılmalar gelir (`secim.js > SIMDIKI`), kalanı altta. Yanılma listesine madde eklenirse `YANILMA`'ya resmi, `SIMDIKI`'ye duruşu yazılır. Hükmü duruma bağlı yanılma (`SARTLI`) kırmızı "sehiv secdesi" satırı almaz: satır, altındaki "kalkmadıysanız gerekmez" cümlesiyle çelişir.
- **Android uzun basışta `click` göndermez:** düğme yarım saniye basılı tutulunca da çalışsın diye `uygulama.js`'te `contextmenu` + `pointerup` karşılığı var, kaldırma. Sayfada metin seçimi kapalıdır (arama kutusu dışında): uzun basış yazıyı seçip sahnenin üstünde yeşil seçim tutamaçları bırakıyordu. Emülatörde "dokunuş işlenmedi" belirtisinin nedeni de buydu. Nöbetçi: `namazRehberi.test.ts`.
- En çok basılan düğme (oynat) altta ortadadır, Yanıldım ve ses iki yanındadır; hız Ayarlar'dadır. Ses açık gelir, Camideyken kapalı; ilk seste kimin okuduğu (`sesliOkunan`) bildirilir.
- **Kadraj sahnenin en-boy oranından hesaplanır** (`uygulama.js > kare`, `hedef`, `darPay`), ekranın genişliğinden değil: yatay tablette sahne dar ve uzundur, sabit uzaklıkta kişi kesilir. Kadraj değişince niyet, secde, ilk oturuş ve imamla kılınışa 412×690, 360×640, 720×655 ve 1000×700 boyunda, iki cinsiyette bak: el okları ve "Secde yerine" halkası görünmeli, "İmam" ve "Siz" başın üstünde durmalı.
- **Baş, Eller, Ayaklar mercekleri her dilde sağdadır:** kişi her dilde sola döner, sola konan mercek secdede ellerini örter. Yazılar el oklarının altına iner (`isaretler.js`).
- Yazı boyu üç kademedir (`RehberTercihi.boy`), yalnız okunan metni büyütür. Metni büyütme düğmesi sahneyi kapatır, okuma alanı boşalan yeri doldurur: `#oku` kuralı değişince büyütülmüş hâle de bak (`#panel>#oku` özgüllüğü `.buyuk #oku`yu ezer).
- Yeni duruş eklenince şeride yalnız onun resmi eklenir (`serit-*` 176 px'lik hücreler, sıra `adimlar.js`'teki duruş sırası) ve `sayfa.html`'deki `background-size` (duruş sayısı × %100) büyütülür; unutulursa bütün küçük resimler kayar.
- Küçük resimler (`serit-*` duruşlar, `kart-*` kılınış) sahnenin kendi figüründen çekilir; `kaynak/` altında kullanılmayan dosya bırakma, özeti pakete girer.
- Sayfanın istediği her metin sözlükte olmalı, yoksa ekranda "undefined" yazar. Nöbetçi: `namazRehberi.test.ts`.

## Namazlar ve okunanlar
- `src/core/rehber/namazlar.ts`: hangi namaz kaç bölüm, bölümün adımları (duruş, hareket parçası, okunanlar, yapılacak iş). Saf veri; sayfa da aynı dosyayı paketler. Yeni namaz eklemek = `NAMAZLAR`'a satır, sözlükte `namaz` + `not` + `niyet`, `namazlar.test.ts`'e beklenen sıra.
- **İki rekâtta bir selam verilen uzun namaz `yinele` ile döner** (teravih 10, evvâbîn 3): bölüm bitince düğme "3. rekât" der, rekât numarası sürer, sıradaki bölüm ancak son selamdan sonra gelir (`uygulama.js > siradaki`).
- `okumalar.ts`: Arapça satırlar ve elle yazılmış Türkçe okunuş. Kur'an satırında metin durmaz, `ayet` numarası durur; metin ve mealler `assets/rehber/ayetler.bin`'dedir (Tanzil, QuranEnc; `node scripts/icerik/rehber-ayetleri-uret.js`, elle düzenleme). Nöbetçi: Türkçe okunuş ile Arapçadan üretilen okunuşun ünsüzleri aynı olmalı.
- `okunus.ts`: öbür dillerin okunuşunu Arapçadan üretir (Latin ya da Kiril); Arap yazısı kullanan dilde okunuş gösterilmez.
- Duaların anlamı sözlüktedir (`sayfa.anlam`), Arapça sözlüğe girmez. Dua erkek, kadın ve çocuk için değişiyorsa anlam ortak parçalardan kurulur (`ANLAM_PARCALARI`).
- Süre: kayıt ya da anlatım varsa sıradaki satıra o bitince geçilir, yoksa satırın harf sayısı kadar beklenir (`sesAkisi.ts > zamanla`).

## Kılınış: tek başına, imama uyarak, sonradan katılarak
- Seçim `Secenek`'tedir (`imam`, `yetisme`); niyet adımında ve rekât satırına dokununca açılan pencerede yapılır. Adımları sayfa değil `adimlariKur` kurar.
- **İmama uyma seçimi SAKLANMAZ:** dün camide seçen, bugün evde tek başına Fâtiha'yı atlardı. Sayfa tek başına açılır, Camideyken imamla (`ayar.camide`). Konu olarak açılan pencere de seçim yapmaz, yalnız sorar. İmama uyarken rekât düğmesi "İmamla 1. rekât" yazar. Nöbetçi: `namazRehberi.test.ts`.
- **Ses göstergesi** (`Adim.ses`) üç durumdur: kendi duyacağı kadar (`gizli`), sesli de okunur (`serbest`), imam sesli okur siz dinlersiniz (`dinle`). Sabah, akşam ve yatsının ilk iki rekâtı, cuma ve bayramda imam açıktan okur; imama uyan kıyamda Fâtiha ve sûre okumaz, Sübhâneke, tesbihler ve son oturuşu kendi duyacağı kadar okur.
- **Sonradan katılan (mesbûk):** imamla oturuşta yalnız Tahiyyat okunur, imam iki yana selam verince selam vermeden kalkılır; rükûsuna yetişilen rekât kılınmış sayılır. Kaçan rekâtlar okuma bakımından baştan, oturuş bakımından sondan sayılır (akşamın son rekâtına yetişen iki rekâtın arasında da oturur). Kaynak: Diyanet İlmihali, "Mesbûk".
- Oturuşta beden kameraya sığmazsa `uygulama.js > beden()` eşiği (+32) kamerayı kaydırır; eşiği küçültme, baş kesilir.

## Cemaat sahnesi
- **İmama uyma seçilince (ve hutbede) sahneye imam ve saf gelir** (`cemaat.js` yerleşim ve zaman, `sahne.js > Es, Iz, cemaat`). Saf düzeni Diyanet İlmihali I, s. 273-274: cemaat imamın arkasında, önce erkekler, en arkada kadınlar. Kişi safın pencere tarafındaki ucundadır ki kamera onu başkasının arkasında bırakmasın. Kadının önünde başka saf olur, tek kadın bile imamın hizasına geçmez.
- **Cemaat imamı geriden izler, kimse öne geçmez:** hareket bir kez hesaplanıp `Iz` kaydına yazılır, kişi ve yanındakiler aynı kaydı 0,5-1 sn gecikmeyle okur (`gecikme`, kişiden kişiye ve adımdan adıma küçük farkla). Yeni figür kendi başına oynatılmaz. Kaynak: Buhârî, Ezân 52; Diyanet "imamla birlikte, öne geçmeden" der, sahne kısa gecikmeyi seçer. Nöbetçi: `cemaatSahnesi.test.ts`, `sesAkisi.test.ts`.
- **Sonradan katılan imamın iki yana selamını bekler** (`sesAkisi.ts > IMAM_SELAMI`, sn): imamın selamı uzarsa bu süre de uzar.
- **Erkek safı imamın önünden, kadın safı arkadan görünür** (`KAMERA`). Önden bakarken kıble duvarı çizilmez; `onden` zemini ve yan duvarı onun ötesine sürdürür, yoksa ekranın köşesinde odanın dışı görünür. Açı değişince 360, 412 ve 1100 genişlikte rükû ile secdeye bak: imamın başı namaz düğmesinin altında kalmasın ("İmam" yazısı düğmeye değerse kendiliğinden yana kayar, `isaretler.js > adlar`).
- **Kayıttan alınan parçanın son karesine de bak:** `selam_sol`'un ardından kayıt kesilir ve son kareleri bozuktur, namaz o karede biter. Nöbetçi: `sesAkisi.test.ts`.
- **Kumaş yalnız kişi için ve saniyede en çok 30 kez hesaplanır**, öbür figürler seyrek üçgenle çizilir; çok yavaş cihazda saftakiler birer birer çekilir (`seyrelt`), imam ve kişi kalır.

## Sehiv ve tilavet secdesi
- İkisi `NAMAZLAR`'da kendi kaydıdır. "Yanıldınız mı?" penceresi (`konu: 'yanilma'`) hangi yanılmada ne yapılacağını söyler; imama uyan kendi yanılması için sehiv secdesi yapmaz. Sonradan katılan, tek başına kıldığı rekâtta yanılırsa yapar; imamla yaptığı secde bunun yerine geçmez. İmama uyma seçiliyken kişinin kendi hâli ("İmama uyarken" ya da tek başına kıldığı rekâttaysa "Yetişemediğim rekâtları") en üstte açık gelir (kaynak: Merâkı'l-felâh, Sehiv Secdesi bölümü, "ولو سها المسبوق فيما يقضيه سجد له أيضا").
- İkisinin ilk adımı önce nedenini söyler (`sehivNeden`, `tilavetNeden`), sonra ne yapılacağını. Kaynak: Diyanet İlmihali, "Sehiv Secdesi" ve "Tilâvet Secdesi".
- Tilavet secdesinin kalkışında eller bağlanmaz: `dogrul` ve `sal` parçalarını `klip.js` kalkış ve selamdan keser, figür dosyasında adları yoktur.
- `SECDE_AYETLERI` on dört ayettir. Günün ayeti bunlardan biriyse sayfasında tilavet secdesi satırı çıkar.

## Tesbihat
- Üç tür vardır (`Secenek.tesbihat`). **Normal:** ilmihaldeki tesbihat, varsayılan budur. **Küçük:** istiğfar ve Salât-ı Münciye ile başlar, 33 kelime-i tevhidle biter, her vakit aynıdır. **Büyük:** ayrıca vakte göre değişir (sabah ve ikindide Tercümân-ı İsm-i A‘zam, öğle, akşam ve yatsıda İsm-i A‘zam; sabah ve akşamda "ecirnâ" ve on tevhid; sonda vaktin aşrı).
- Küçük ve büyük tesbihatın sırası ilmihalde yoktur, yaygın tesbihat metinlerinden alındı; sayfadaki notlar sıranın bölgeye göre değişebileceğini söyler (`bilgi.tesbihat`). Yalnız bir topluluğa özgü ifade alınmaz.
- Son sünneti olan vakitte (öğle, akşam, yatsı) selamdan hemen sonra okunanlar farzın sonundadır, kalanı son sünnetten sonra gelir (`selamdanSonra`).
- **Namazdan sonra sayılan zikir tesbihle ya da sağ elin parmaklarıyla sayılır.** 33'lük zikirde figür tesbih çeker (`durus: 'tane'`), "Tesbihle | Parmakla" düğmesi değiştirir, seçim saklanır (`Secenek.sayma`). 3, 7 ve 10 kez okunanlar hep parmakladır (`durus: 'tesbih'`), seçici çıkmaz. Parmakla sayarken başparmak her tekrarda sıradaki boğuma değer, on temasta bir tur döner. Dayanak: Ebû Dâvûd, Vitir 24 (nr. 1501-1502, "sağ eliyle sayardı"); TDV İslâm Ansiklopedisi, "Tesbih". Tesbih kullanmak da caizdir; belirli bir boğum sırası rivayet edilmemiştir. **Namazın içinde (rükû, secde, tesbih namazı) sayan figür koyma**, ne parmakla ne tesbihle, Hanefî'de mekruhtur. Nöbetçi: `namazlar.test.ts`.
- **Parmak saate değil sayıya bağlıdır:** figür verisinde `say` işaretinden sonra her `TS` karede bir boğum vardır (`klip.js > sayKare`), sayfa söylenen tekrarı ya da halka dokunuşunu kareye çevirir. Üretimde nefes bu bölümde kapalıdır, sayfa oturuşun nefesini üstüne ekler.
- **Tesbihin ipi çalışırken hesaplanır** (`kaynak/tesbih.js`: 33 tane, imame, püskül; çizimi `sahne.js > Tesbih`), figür verisinde yalnız tutulan nokta, parmak boğumları ve seccadedeki yeri vardır (`tes`). El `al` parçasıyla tesbihi seccadeden kaldırır, `cek` her `TS` karede bir tane çeker, zikir değişince el inmez, imame de geçilir; sonda `al` tersten oynar. İp önce işaret parmağının ucunu sarar, gerisi serbest sarkar: ipi avucun içinden geçiren tutuş dolanıyordu. Komşu taneler hızını paylaşır ve yalnız yatık kumaş zemin sayılır (karnın önü değil); yoksa kucaktan kalkarken tesbih arada bir büzüşür. Bu her oynatışta görülmez, ip değişince hareketi en az otuz kez oynatıp boyunu ölç. Nöbetçiler: `tesbih.test.ts`, `sesAkisi.test.ts`.
- **Birbirinden uzak iki kare karışırken kemiğin yeri mafsalında karışır** (`sahne.js > poz`, veride `mafsal`): dönüş ve yer ayrı ayrı karışınca zikir değişirken başparmak yarım metre uzuyordu. Kareleri karıştıran yeni bir geçiş yazılırsa el yakından ve geçişin ORTASINDA denetlenir; durağan karede görünmez.
- **Avucu ya da parmağı anlatan yazı elin altında durur** (`isaretler.js`; dua, şehadet, sayma), yoksa anlattığı eli kapatır. Tesbih çekerken yazı sarkan halkanın da altına iner. Sayarken bakış çizgisi ve ok da konmaz (`YON.tesbih`, `YON.tane`). İkisine birden yer yoksa el yazısı kalır.
- **Sayarken değen boğum halkayla gösterilir** (`isaretler.js`, başparmak ucu `yon.R.basp`): ten tene değdiği için temas renkten seçilmez. "Eller" bakışı avucun içine bakar (`DURUS.tesbih.kam.el`); yandan bakış hangi boğuma değdiğini göstermez.
- **Halka okuma alanında yapışkandır, metin yanında kayar** (`sayfa.html > #oku section:has(#halka)`): ses okununca alan okunan satıra kayar, halka üstte kalırsa sayı tam sayılırken kaybolur.
- **Dua bitince eller yüze sürülür.** Dayanak: Tirmizî, Daavât 11; Diyanet sünnet sayar, rivayeti zayıf bulan âlimler vardır.
- **Kişi okurken dudakları kıpırdar** (`Insan.agiz`), dinlerken ve anlatım sürerken kapalıdır: metin "dilinizi kıpırdatarak okuyun" der.
- Seçim saklanır. Süren vakit "Kıldım" olunca ana ekrandaki "Namaz rehberi" bağlantısı "Tesbihat" olur.
- Teşrik günlerinde farzın selamından hemen sonra teşrik tekbiri gelir (sonradan katılan imamla değil, kendi rekâtlarını bitirip selam verince söyler; kaynak: Dürrü'l-muhtâr, teşrik bahsi): `SiradakiNamazServisi` günün teşrik vakitlerini (`core/ozelGun/tesrik.ts`) `ayar.tesrik` ile sayfaya yollar. Yalnız Diyanet takvimi seçiliyken; başka takvimde bayram bir gün oynayabilir. Nöbetçi: `SiradakiNamazServisi.test.ts`.

## Doğrudan açılma ve arama
- `NamazRehberi` ekranı `{ namaz?, konu?: 'kilinis' | 'yanilma', anaEkrandan? }` alır (`RehberHedefi`). Hatırlatan her yüzey rehberi bu parametreyle, kişinin o an ihtiyacı olan yerde açar.
- Ayarlar araması rehberin konularını da bulur (`aramaIndeksi.ts > REHBER_NAMAZLARI, REHBER_KONULARI`); metin rehberin kendi sözlüğündendir, ayrı arama metni yazma. Listenin içindeki arama ("Namaz ya da konu arayın") Türkçe harf farkını yok sayar.

## Yapı
- Görünen her şey tek sayfadır: kaynak `scripts/rehber/kaynak/` → `npm ci --prefix scripts/rehber && npm run paketle --prefix scripts/rehber` → `assets/rehber/sayfa.html`. **`sayfa.html`'i elle düzenleme; kaynağı değiştirince yeniden paketle.** Nöbetçi: `namazRehberi.test.ts` (kaynağın özeti sayfada yazar).
- Figür ve oda verisi `assets/rehber/*.bin`: kendini `window.V3B[ad]`'a yazan klasik betik. Neden: `file://` sayfasında `fetch` ve ES modülü çalışmaz, `<script>` çalışır. Bu dosyaları üreten araçlar depoda değildir.
- Hareketler tek kayıtta ardışık parçalardır; adım parçanın adını söyler, `kaynak/klip.js` hangi kareden hangi kareye oynanacağını ve okurken nerede beklendiğini kurar. **Kendiliğinden geri dönen harekette (`TEPE`) duruşun bittiği ve dönüşün bittiği kareyi yaz:** yazılmazsa figür sonraki hareketin duruşuna sıçrar (cenaze selamında yaşandı).
- **İşaret ve yakın bakış adımın BİTTİĞİ duruşu anlatır, adını değil** (`adimlar.js > bitis`): ek tekbir ve kunut tekbirinde eller adımın sonunda iner ya da bağlanır, "avuç içi kıbleye" etiketi orada yanlış olur. Duraklatılmışken yakın bakış, duruşun bitmiş hâline gider. Rükûda el kamerası eğik gövdeyi de gösterecek kadar geridedir; yakın kadraj ayakta duruyor sanılıyor. Nöbetçi: `namazlar.test.ts`.
- **İşaretin yazısı ancak eskisi söndükten sonra değişir** (`isaretler.js`): hemen değişirse figür ayaktayken "dizleri kavrar" yazar.
- WebView `@expo/dom-webview`'dir (Expo ağacında zaten vardı). `useExpoModulesBridge` AÇMA: sayfaya bütün native modülleri verir.
- **İkinci figür yüklenirken çizim durur** (`uygulama.js > dur`): kare döngüsü sürerken yavaş ekran kartında betik yüklemesi hiç sıra alamıyor, figür değişmiyordu. Aynı nedenle beklerken kare 150 ms'yi geçiyorsa kareler arasına boşluk konur (`dongu`), yoksa dokunuş işlenmez.
- **Sayfa eski WebView'da da açılır (emülatörde 113):** `float: inline-end` gibi 114 sonrası CSS yazma; bilgisayardaki tarayıcıda düzgün görünür, telefonda kapat düğmesi başlığın üstüne çıkar. `mask`'ın yanına `-webkit-mask` da yaz (öneksizi 120'de geldi). Emülatör karesine bak. Namaz listesinin gökyüzü (çok duraklı `linear-gradient`) ile `#oku`'nun `mask`'ı aynı karede çizilince emülatör donup kapanıyordu; `:root:has(dialog[open]) #oku` kuralı maskeyi her pencere açıkken kapatır, kaldırma. Aynı nedenle sayfada `#oku`'dan başka `mask` yok: resim şeridinin kenarı üstüne binen iki duraklı geçişle solar.
- **Figür dururken kare çizilmez (`uyku`/`uyan`):** oynatma ve dokunuş bitince 3 sn sonra döngü uyur, yalnız göz kırpma için uyanır (pil). Sahneyi dokunuş dışında değiştiren yeni yol (`bagla` ve `boyut` dışında) `uyan()` çağırmalı, yoksa ekran sonraki göz kırpmaya kadar eski karede kalır.
- **Ses başladıktan sonraki bekleme sınırı (`sesAkisi.ts`, 180 sn) en uzun kayıttan uzun kalır:** 48:29 kaydı 118 sn; kısa sınır âyeti yarıda "bitti" sayar. Nöbetçi: `sesAkisi.test.ts`.
- Ekran odakta değilken ya da uygulama arkadayken `gorunur(false)`: kare çizilmez, oynatma ve ses durur. WebView yine mount kalır (sekmeye dönüş ucuz).
- Sistem sayfanın sürecini kapatırsa (bellek) WebView yeni `key` ile kurulur; üçüncüde hata ekranı.
- **İki yerleşim vardır:** panel altta (telefon ve dik tablet) ve yan yana (yatay telefon ve tablet). Yatay tablette sayfa ekranın yalnız bir bölümünü alır (solda menü ve Ayarlar durur, sayfaya yaklaşık 720×655 kalır), bu yüzden eşik ekran boyu değil sayfanın yatay olmasıdır (`orientation`). Koşul `sayfa.html`'deki iki `@media`'da ve `uygulama.js > dar`'da aynı olmalı, yoksa kamera öbür düzene göre kurulur. Boyutlar `:root`'taki değişkenlerdedir (`--film --kare --res --oynat`), kısa ekran yalnız onları küçültür. Sekme çubuğu bu sayfada gizlenir.

- **Figürün hareketi değişince el, parmak ve bilek her duruşta ve her geçişte yakından denetlenir** (iki figürde; önden, iki yandan, üstten): el bedene, öbür ele ya da kumaşa gömülmez, parmaklar bitişik ama tahta gibi düz değildir, bilek 40 dereceden çok yana bükülmez. Duada iki avuç hafif çukur, göğe bakar. Neden: bütün beden karesinde el küçük kaldığı için bozuk el fark edilmiyor. Ardından `serit-*` ve `kart-*` küçük resimleri yeni figürle yeniden çekilir.
- **Rükûya inerken eller önce iki yana iner, gövde eğilirken dizlere gelir.** Diyanet TV'nin namaz videosunda (`OQCaR6bS5fA`, 116-118. ve 208-210. sn) ve Fazilet Takvimi'nin tarifinde böyledir; Diyanet İlmihali bu ara hareketi ayrıca yazmaz. Yana inince ayakta beklenmez, tekbir eğilmeyle birlikte söylenir.
- **Erkek secdede topuklarını birleştirir** (diz yere değince birleşir, kalkmadan ayrılır). Dayanağı Hz. Âişe hadisi (İbn Huzeyme, İbn Hibbân, Hâkim, Beyhakî) ve İbn Âbidîn. Diyanet İlmihali yalnız ayak parmaklarını kıbleye yöneltmeyi yazar; Şâfiî kaynaklar ayakları ayrı tutar. Kadın için kaynak bulunmadı, kadın figüründe değiştirilmez. Rükûdaki topuklar ayrı konudur, mezheplere göre değişir. İki kuralı üretim hattındaki `kural.py` denetler.
- **Kıyafet derinliği (`sahne.js` `geri`/`one`):** gömlek öne, pantolon ve paçanın altında kalan bacak derisi geriye çizilir ki yakın duran kumaşlar birbirini delmiş görünmesin. Paça ucunda pantolon geriye itilmez, yoksa topuk paçanın önünde yırtık gibi görünür; deri payı pantolonunkinden büyük kalır. Denetim: secdeye iniş ve kalkışı arkadan yakın çek.
- **Tuvalin boyutu değişince aynı karede yeniden çizilir** (`uygulama.js > boyut`): boyut atamak tuvali siler, sonraki kareye bırakılırsa sahne bir an kararır (adım metni uzayıp kısaldıkça olur).

## Metnin sığması
- **Metin uzayınca önce okuma alanı daralır, düğmeler ekranda kalır:** gövde ve panel dikey `flex`'tir, yalnız `#oku` küçülür (içi kayar). Sabit yükseklik ya da ızgara satırı verme; Urducada kumanda satırı ekranın altına taşıyordu.
- Gizli öğe ölçülemez: pencere açıldıktan (`ac`, `kilinisSigdir`), başlarken ile kılarken arasında geçildikten (`hazirMi`) sonra yazılar yeniden sığdırılır.
- Kısa etiket sözlükte kısa tutulur: düğme ve çip tek sözcük, duruş adı en çok iki satır. Sığmayan yazı `kucult` ile 10 px'e kadar iner; o sınıra dayanan metin çeviride kısaltılır. Adım başlığı ile rekât düğmesi hep tek satır yüksekliğindedir (`baslikSigdir`), çünkü ikinci satır alttaki düğmeleri ekrandan iter. Sayfadaki `*{min-width:0}` yüzünden başlık sessizce daralır ve ölçüm taşmayı görmez; o satırdaki `flex:none` kalkmaz. Boyut değişince resimlerin yeri `filmOlc` ile yeniden ölçülür.
- Başlık satırı sığmazsa sırayla yazı küçülür, başlık iki satır olur, rekât düğmesi simgeye iner, en son başlık bölünür (`iki`, `simge`, `sar`). Urduca (Nestalik) geniş satır aralığı ister. Korece ve Japonca sözcük ortasından bölünür: `keep-all`, Japonca adlarda bölünme yeri görünmez boşlukla (U+200B) verilir.
- Çeviri ya da yerleşim değişince 320×568, 360×640, 360×740, 740×360, 800×1200 ve 1024×700 boyutlarında taşma ve çakışma ölç; Hint yazıları, Urduca, N'Ko ve Khmer'e ayrıca gözle bak.
- Secde görünümünde figür küçülüp aşağı kayar (`darSecde`); yoksa baş merceklerin altında kalır. Kamera ya da mercek sütunu değişince secdeyi 360 ve 411 genişlikte, Türkçe ve Arapça denetle.

## Köprü sözleşmesi
| Yön | Ad | İçerik |
|---|---|---|
| uygulama → sayfa (açılış) | `injectedJavaScriptObject` | `{ veri, tema, saklanan, dil, rtl, yazi, rakamlar, metin, adlar, kucuk, simdi, mezhep, sesler, ses, yer, kabul, hata, kapat, yeniden, ayarlar }` (`yazi`: `[normal, kalın]` yazı tipi dosyası; Urduca Nestalik ve iPhone'da N'Ko, diğer dilde boş) |
| uygulama → sayfa | `window.rehber` | `gorunur(bool)` · `tema({...})` · `sozBasladi(no)` · `sozBitti(no, sonuc)` · `kapat()` (bilgi penceresi) |
| sayfa → uygulama | `postMessage` | `acildi` · `hazir` (açılış süreleri, günlüğe yazılır) · `sakla` · `soyle` · `cal` · `hazirla` · `titre` · `sus` · `yer` · `oyna` · `bilgi` · `kaynak` (tipler `RehberMesaji`) |

Kaynak bağlantısının adresi sayfadan alınmaz, ekranda sabittir. Android'de WebView deposu kapalı → tercihleri uygulama saklar (`NAMAZ_REHBERI_TERCIHI`, yedeklenmez).
- **Geri dönüş açılan yere:** ana ekran bağlantısı `anaEkrandan` parametresiyle açar; sayfa Ayarlar yığınında yaşadığı için kapanınca sekmeyi kendisi ana ekrana çevirir.

## Sesin ve hareketin sırası
- **Her adımda sıra aynıdır** (`core/rehber/sesAkisi.ts`): figür önceki duruşta beklerken ne yapılacağı anlatılır, geçiş sözü (tekbir, "semiallâhü") hareketle birlikte başlayıp biter, sonra duruşta okunanlar gelir. İki ses üst üste binmez. Kaynak: Merâkı'l-felâh, namazın kılınışı ("فيبدأ بالتكبير مع ابتداء الانحناء ويختمه"); Diyanet İlmihali tekbiri rükûya "varırken", secdeden "kalkarken" söyletir.
- **Hareketin hızını ses belirler:** `cal` yollamak yetmez, hareket `sozBasladi(no)` gelince başlar (telefonda ses geç açılır) ve kaydın süresine uydurulur. Uzun harekette tekbirin uzun söylenişi (`tekbir-2`, `tekbir-3`) seçilir; ikisi `tekbir-1`'in "lâ" hecesinin uzatılmışıdır. Ses dosyası değişirse `SES_SURESI` de değişir.
- **Yarım kalan satır baştan okunur, bir hata sesi kalıcı kapatmaz:** `kayitYok` ve `anlatimYok` her "Oynat"ta sıfırlanır. Ses tercihi saklanır; Camideyken kapalı açılır. Kısa sürede dönen kişi kaldığı adımdan sürdürür (`RehberYeri`, yalnız bellekte).
- Nöbetçi: `sesAkisi.test.ts` (bütün namazların bütün adımları, gerçek hareket süreleriyle).

## Sesli anlatım
- `RehberAnlatimServisi` → Android `RehberAnlatici.kt` (`rehberAnlat`/`rehberSus`), iOS `ExpoMuhafizAnonsModule` (`anlat`/`anlatimiSustur`). Söz **bitince** çözülür: `bitti | sustu | ses-yok | hata`; baştan sona oynatmada sonraki duruşa o zaman geçilir.
- **`AnonsKonusucu` burada kullanılmaz:** alarm sesinden konuşur, 14 sn'de kesilir, durdurulamaz. Rehber medya sesinden konuşur, çalan müziği kısar.
- **Kulaklık:** ses takılı ya da bağlı kulaklığa gider. Dinlerken kulaklık çıkarsa DURUR, hoparlöre düşmez (Android `ACTION_AUDIO_BECOMING_NOISY`, iPhone rota değişimi); `durdu` döner, oynatma duraklar. Ayarlar penceresindeki "Sesi yalnız kulaklıktan ver" açıkken kulaklık yoksa ses hiç başlamaz (`kulaklik-yok`) ve sayfa takmanızı söyler. Gerçek kulaklıkla DOĞRULANMADI.
- Android 11+ paket görünürlüğü için `TTS_SERVICE` `<queries>` beyanı modülün manifestindedir.

## Deneme
- Tarayıcıda: `sayfa.html`'i `file://` ile aç, `window.ReactNativeWebView`'i (`injectedObjectJson`, `postMessage`) sahtele. Emülatör: `scripts/maestro/ozellik/29-namaz-rehberi.yaml` + `29b-…-devam.yaml` (pencere açıkken arkada duran sahne çizilmez, pil için; emülatör donarsa günlük kare klasöründeki `logcat.txt`'tedir).
- Emülatör ekran kartını yazılımla taklit eder; hız yalnız gerçek telefonda ölçülür.
- **Gerçek cihazda ve iPhone'da DOĞRULANMADI:** hız, ısınma, ses geçişleri.

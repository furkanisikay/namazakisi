/**
 * Yeni Özellik Kataloğu
 *
 * Uygulamaya eklenen yeni özelliklerin tek kaynağı. Rozet, "Neler Yeni" kartı
 * ve "Neler Yeni" sayfası bu listeden beslenir.
 *
 * Yeni bir özellik duyurmak için: diziye en üste bir nesne ekle. Tüm yüzeyler
 * (rozet + kart + sayfa) otomatik güncellenir; ek kod gerekmez.
 *
 * BİR ÖZELLİK = BİR ÖĞE. Özellik değiştiyse (iç testte ya da sonradan) YENİ öğe
 * ekleme: mevcut öğenin metnini bugünkü hâle getir, `surum`/`tarih`'i son değişikliğin
 * değeriyle güncelle. Görülme `<id>@<surum>` anahtarıyla tutulduğu için yükseltilen
 * `surum` duyuruyu kullanıcıya yeniden "yeni" gösterir (`core/utils/yeniOzellikGorulme.ts`).
 * İki öğeyi birleştirirken en eski `id`'yi koru, diğerlerini `oncekiIdler`'e yaz.
 * `id`'yi asla değiştirme.
 *
 * KOPYA YAZIM KURALLARI (önemli):
 *   - Her zaman kibar "siz" dili kullanın ("ekleyebilirsiniz", "görürsünüz").
 *   - Metin özelliğin BUGÜNKÜ hâlini anlatır; "artık", "eskiden" diye tarihçe yazmayın.
 *   - Teknik terim yok (kanal, TTS, API…): "sesli okuma", "bildirim", "alarm" deyin.
 *   - Cihaz/işletim sistemi sürümü ve izin şartı yazmayın.
 *   - `baslik` dikkat çekici ve net olsun.
 *   - `aciklama` tek bakışta özelliğin ~%70'ini anlatan özet olsun (kapalı görünüm).
 *   - `detayAciklama` + `detaylar` ile tıklayınca açılan detayda tam resmi verin.
 */

/**
 * Duyurunun yalnız özelliği taşıyan cihazda görünmesi için yetenek anahtarı.
 * Çözümü sunum katmanındadır (`presentation/hooks/yeniOzellikYetenegi.ts`).
 */
import type { Sozluk } from '../dil/sozluk/tr';

export type YeniOzellikYetenegi = 'iosWidget' | 'appleWatch' | 'gercekAlarm' | 'googleDrive' | 'ipad' | 'kontrolMerkezi' | 'sesDosyasi' | 'iosSesDosyasi';

/** Duyurunun görüneceği platformlar. */
export type YeniOzellikPlatformu = 'android' | 'ios';

export interface YeniOzellik {
    /** Benzersiz kimlik (kalıcı; değiştirme) */
    id: string;
    /**
     * Bu öğeye birleştirilmiş eski duyuruların kimlikleri. Eski (yalın kimlikli) görülme
     * kaydında kullanıcı ancak `id` ile birlikte bunların HEPSİNİ görmüşse öğe görülmüş sayılır.
     */
    oncekiIdler?: string[];
    /**
     * Özelliğin GERÇEKTEN bulunduğu platformlar — ZORUNLU: yalnız Android'e gelen bir
     * özellik iPhone kullanıcısına (ya da tersi) duyurulmaz. İkisine birden geldiyse
     * `['android', 'ios']`. Platform içinde ayrıca bir build/cihaz koşulu varsa
     * (widget uzantısı, saat hedefi) `yetenek` de verilir.
     */
    platformlar: YeniOzellikPlatformu[];
    /** Duyurulan içeriğin son değiştiği sürüm (örn. '0.22.0'); yükseltmek yeniden gösterir */
    surum: string;
    /** Son değişiklik tarihi — 'YYYY-MM-DD' (Neler Yeni sıralaması için) */
    tarih: string;
    /** Dikkat çekici başlık */
    baslik: string;
    /** Tek bakışta özelliği anlatan özet (kapalı görünümde gösterilir) */
    aciklama: string;
    /** Açılınca gösterilen detaylı paragraf */
    detayAciklama?: string;
    /** FontAwesome5 ikon adı */
    ikon: string;
    /** Ayarlar yığınındaki hedef sayfa (CTA + menü rozeti eşlemesi) */
    hedefSayfa?: string;
    /** CTA buton etiketi (örn. 'Hemen kurun') */
    ctaEtiketi?: string;
    /** Ayarlar üstünde kapatılabilir tanıtım kartı gösterilsin mi */
    kartGoster?: boolean;
    /** Açılınca gösterilen madde madde detaylar */
    detaylar?: string[];
    /** Verilirse duyuru yalnız bu yetenek varken görünür (ör. iPhone widget'ı). */
    yetenek?: YeniOzellikYetenegi;
    /** Metni zaten sözlükte duran özellik: çevirisi yazılmamış dilde duyuru oradan kurulur. Çeviriler: `yeniOzellikCevirileri.ts`. */
    sozlukten?: (s: Sozluk) => YeniOzellikCevirisi;
}

/** Bir duyurunun çevrilen alanları. */
export type YeniOzellikCevirisi = Pick<YeniOzellik, 'baslik' | 'aciklama' | 'detayAciklama' | 'ctaEtiketi' | 'detaylar'>;

export const YENI_OZELLIKLER: YeniOzellik[] = [
    {
        id: 'uygulamadan-ekle',
        platformlar: ['android'],
        surum: '0.107.0',
        tarih: '2027-01-01',
        baslik: 'Ana ekranınıza tek dokunuşla ekleyin',
        aciklama: 'Kutuların bugünkü hâlini görüp beğendiğinizi ana ekranınıza, "Kıldım" düğmesini hızlı ayarlara uygulamadan ekleyebilirsiniz.',
        detaylar: [
            'Bilekliğinize bütün bildirimler mi yoksa yalnız hatırlatmalar mı gitsin, aynı sayfadan seçebilirsiniz',
            'Otomasyon rehberindeki kelimeler dokununca kopyalanır',
        ],
        ikon: 'plus-square',
        hedefSayfa: 'SaatVeWidgetAyarlari',
        ctaEtiketi: 'Kutuları görün',
    },
    {
        id: 'yedege-dokunun',
        platformlar: ['android', 'ios'],
        surum: '0.107.0',
        tarih: '2027-01-01',
        baslik: 'Yedeğinize dokunun, kayıtlarınız gelsin',
        aciklama: 'Yedek dosyanıza dokununca uygulama açılır. Telefonda henüz kayıt yoksa başka soru sormadan geri yükler.',
        ikon: 'undo',
        hedefSayfa: 'YedeklemeAktarim',
        ctaEtiketi: 'Yedeklemeyi açın',
    },
    // Rekât sayma: öbür dillerde duyuru sayfanın kendi sözlüğünden kurulur.
    {
        id: 'rekat-sayma',
        platformlar: ['android', 'ios'],
        surum: '0.105.0',
        tarih: '2027-01-01',
        baslik: 'Kaçıncı rekâttasınız, telefonunuz titreşimle söylesin',
        aciklama: 'Telefon cebinizdeyken her rekâtta o rekâtın sayısı kadar titrer. Namaz bitince kapanır, vaktiniz kılındı olarak işaretlenir.',
        detayAciklama: 'Hareketleriniz kaydedilmez, telefonunuzdan çıkmaz. Sayaç yanılabilir; eksik ya da fazla saydığını düşünürse işaretlemeden size sorar.',
        ikon: 'pray',
        hedefSayfa: 'RekatAyarlari',
        ctaEtiketi: 'Rekât saymayı açın',
        sozlukten: (s) => ({ baslik: s.rekat.baslik, aciklama: s.rekat.ozet, detayAciklama: s.rekat.gizlilik, ctaEtiketi: s.rekat.say }),
        kartGoster: true,
        detaylar: [
            'Dilerseniz yalnız fazla rekâtta titresin; diğer rekâtlarda sessiz kalır',
            'Alıştığınız namaz saatini öğrenir: vakti gelince saymaya hazır olur ya da size hatırlatır',
            'Her vakit ayrı ayarlanır: hangi sünnetler sayılsın, ne zaman titresin, kendiliğinden başlasın mı',
            'Bildirim panelindeki kısayollardan tek dokunuşla başlatabilirsiniz',
        ],
    },
    {
        id: 'sabah-alarmi',
        platformlar: ['android'],
        surum: '0.106.0',
        tarih: '2027-01-01',
        baslik: 'Alarmınız sabah namazını kaçırıyorsa akşamdan söyler',
        aciklama: 'Telefonunuzun alarmı güneşten sonraya kuruluysa yatsıda bir bildirim gelir. Düğmesine basınca namaza yetişeceğiniz saate alarm kurulur.',
        detaylar: [
            'Kendi alarmınız silinmez, yanına bir alarm eklenir',
            'Aynı saat için her gece söylemez',
            'Hatırlatmalar sayfasından kapatabilirsiniz',
        ],
        ikon: 'bell',
        hedefSayfa: 'Hatirlatmalar',
        ctaEtiketi: 'Ayarını görün',
        kartGoster: true,
        sozlukten: (s) => ({ baslik: s.hatirlatma.sabahAlarmi.baslik, aciklama: s.hatirlatma.sabahAlarmi.ozet }),
    },
    {
        id: 'ekran-koruyucu',
        platformlar: ['android'],
        surum: '0.106.0',
        tarih: '2027-01-01',
        baslik: 'Şarjdaki telefonunuz ve tabletiniz vakitleri gösterir',
        aciklama: 'Cihazınız şarjda boşta kalınca saati, sıradaki vakte kalan süreyi ve güneşin gökteki yerini gösterir. Gece ekran kısılır.',
        detaylar: [
            'Saat ve widget sayfasından ekran koruyucu ayarını açıp Namaz Akışı’nı bir kez seçmeniz yeter',
        ],
        ikon: 'tablet-alt',
        hedefSayfa: 'SaatVeWidgetAyarlari',
        ctaEtiketi: 'Seçin',
        sozlukten: (s) => ({ baslik: s.saat.sayfa.ekranKoruyucu, aciklama: s.saat.sayfa.ekranKoruyucuOzet }),
    },
    {
        id: 'telefona-gecis',
        platformlar: ['android'],
        surum: '0.106.0',
        tarih: '2027-01-01',
        baslik: 'Yeni telefonunuza kayıtlarınızla geçersiniz',
        aciklama: 'Yeni Android telefonunuzu kurarken eski telefonunuzdan kopyalamayı seçin. Namaz kayıtlarınız, seriniz ve ayarlarınız uygulamayla birlikte gelir.',
        detaylar: ['Kayıtlar iki telefon arasında geçer, buluta yedeklenmez'],
        ikon: 'exchange-alt',
    },
    {
        id: 'seccadeli-acilis',
        platformlar: ['android', 'ios'],
        surum: '0.103.0',
        tarih: '2027-01-01',
        baslik: 'Uygulamaya seccadeden girilir',
        aciklama: 'Her açılışta vaktin renginde bir seccade serilir, mihrabında kalan süre yazar ve içeri girersiniz.',
        detaylar: [
            'Beş vaktin beş ayrı seccadesi vardır',
            'Günü tamamlama hatırlatması gece sessizliğinde ses çıkarmaz',
            'Hatırlatmalar geldiği hâlde birkaç gün hiç işaretlemezseniz daha az hatırlatmayı önerir',
        ],
        ikon: 'mosque',
    },
    {
        id: 'hassas-algilama',
        platformlar: ['android'],
        surum: '0.102.0',
        tarih: '2027-01-01',
        baslik: 'Alt kattaki mescidi telefonunuz tanır',
        aciklama: 'Aynı binada mescide indiğinizi ofisinizden ayırt eder. Haritada yerinizi ekleyin, içindeyken bir kez dokunun.',
        ikon: 'layer-group',
        hedefSayfa: 'Camilerim',
        ctaEtiketi: 'Yerinizi ekleyin',
        kartGoster: true,
        sozlukten: (s) => ({ baslik: s.cami.hassas.baslik, aciklama: s.cami.hassas.aciklama, detaylar: [s.cami.hassas.dokunun, s.cami.hassas.ilkUc] }),
        detaylar: [
            'Bulunduğunuz katı hava basıncından, odayı çevredeki Wi-Fi ağlarından bulur; hiçbirine bağlanmanız gerekmez',
            'İlk üç girişte sorar, sonra kendiliğinden açılır',
            'Bazı telefonlar hava basıncını ölçemez. O telefonda yalnız Wi-Fi’ye bakar ve sormadan açılmaz',
            'Öğrendikleri telefonunuzda kalır, yeri silince silinir',
        ],
    },
    // iPhone: camiye giriş/çıkış bildirimi + bildirimden açmadan "Kıldım" (Android Camideyim bildirimlerinin karşılığı).
    {
        id: 'ios-cami-giris-cikis',
        platformlar: ['ios'],
        surum: '0.96.0',
        tarih: '2026-12-30',
        baslik: 'Camiden çıkınca "Kıldınız mı?" diye sorar',
        aciklama:
            'Vakit yakınında bir camide birkaç dakika kalınca sessiz bir bildirim gelir, çıkınca kılıp kılmadığınızı sorar. "Kıldım"a basmanız yeter, uygulama açılmaz.',
        detaylar: [
            'Önünden geçmek ya da vakit dışında uğramak sayılmaz',
            'Yanından sık geçtiğiniz bir yere "Cami değil" diyebilirsiniz, orada bir daha sorulmaz',
            'İş yerinizin mescidi gibi kendi yerlerinizi Camilerim haritasından ekleyebilirsiniz',
            'Bildirimdeki "Kıldım" uygulamayı açmadan işaretler ve kısa bir dua gösterir',
        ],
        ikon: 'mosque',
        hedefSayfa: 'CamideyimAyarlari',
        ctaEtiketi: 'Açın',
        kartGoster: true,
    },
    {
        id: 'bize-yazin',
        platformlar: ['android', 'ios'],
        surum: '0.102.0',
        tarih: '2027-01-01',
        baslik: 'Bize yazın',
        aciklama: 'İsteğinizi ya da yaşadığınız sorunu tek sayfadan iletin. Neyin gideceğini görür, istemediğinizi çıkarırsınız.',
        ikon: 'envelope',
        hedefSayfa: 'TaniGeriBildirim',
        ctaEtiketi: 'Bize yazın',
        kartGoster: false,
        sozlukten: (s) => ({ baslik: s.genel.ekranlar.TaniGeriBildirim, aciklama: s.genel.yardim.bizeYazinOzet, detaylar: [s.genel.tani.sayfa.gitmez] }),
        detaylar: [
            'Uygulama kendiliğinden kapanırsa sonraki açılışta iletmek isteyip istemediğiniz sorulur',
            'Namaz, kaza ve puan kayıtlarınız gitmez',
            'Yardım sayfasından açılır',
        ],
    },
    {
        id: 'cuma-hutbesi',
        platformlar: ['android', 'ios'],
        surum: '0.96.0',
        tarih: '2026-12-30',
        baslik: 'Cuma hutbesi telefonunuzda',
        aciklama: 'Diyanet’in haftalık hutbesi gelir, internetsiz okunur. Öne çıkan sözlerini kart kart görürsünüz.',
        ikon: 'book-open',
        hedefSayfa: 'CumaHutbesi',
        ctaEtiketi: 'Hutbeyi açın',
        kartGoster: true,
        sozlukten: (s) => ({ baslik: s.hutbe.baslik, aciklama: s.hutbe.kaynak, detaylar: [s.hutbe.hazir, s.hutbe.ayar.ozet] }),
        detaylar: [
            'Cuma hatırlatması o haftanın konusunu söyler',
            'Sözün altındaki düğme sizi metindeki yerine götürür',
            'Hutbede soru varsa çarşamba akşamı bir kez hatırlatılabilir',
            'Bir sözü resim olarak evdekilere gönderebilir, hutbeyi sesli dinleyebilirsiniz',
            'Açmak, kapatmak ve dilini seçmek için Hatırlatmalar sayfasından cumaya girin',
        ],
    },
    {
        id: 'hutbede-telefon',
        platformlar: ['android'],
        surum: '0.96.0',
        tarih: '2026-12-30',
        baslik: 'Hutbede telefona dalarsanız sessizce hatırlatır',
        aciklama: 'Cuma günü camideyken telefon birkaç dakika elinizde kalırsa ekranda tek bir uyarı görürsünüz. Ses ve titreşim yoktur.',
        ikon: 'mobile-alt',
        hedefSayfa: 'CumaHatirlatmaAyarlari',
        ctaEtiketi: 'Ayarını görün',
        kartGoster: false,
        sozlukten: (s) => ({ baslik: s.hutbe.ayar.telefon, aciklama: s.hutbe.ayar.telefonOzeti }),
        detaylar: [
            'Telefon cebinizde, yerde ya da ekranı kapalıysa hiç gelmez',
            'Hangi uygulamayı kullandığınıza bakılmaz',
            'Camide olduğunuzu Camideyim özelliği bilir; o kapalıysa çalışmaz',
        ],
    },
    {
        id: 'koc-onerileri',
        platformlar: ['android', 'ios'],
        surum: '0.94.0',
        tarih: '2026-12-29',
        baslik: 'Vakit kaçınca size göre bir yol önerir',
        aciklama:
            'İşaretlerinize bakar, işinize yarayacak bir özellik varsa haftada en çok bir kez önerir.',
        ikon: 'lightbulb',
        kartGoster: true,
        detaylar: [
            'Sabah namazı sık kaçıyorsa alarm, hatırlatma duyulmuyorsa sesli okuma önerir',
            'Alıştığınız saat işaretsiz geçerse o vaktin ilk hatırlatması öne gelir',
            'Günler kısalınca hatırlatmayı öne almayı, Ramazan bitince sabah alarmını önerir',
            'Yatsıyı erken kıldığınız gecelerin sabahı daha doluysa yatmadan hatırlatmayı önerir',
            'Kaza Defteri’nde biteceği günü ve günde biraz fazla kılmanın ne kazandırdığını görürsünüz',
            'Önerilen özelliği tek dokunuşla açar, aynı yerden geri alırsınız',
            '"Gerek yok" derseniz bir ay sormaz, ikinci kez derseniz o öneri bir daha gelmez',
            'Öneriler için kullanılan kayıtlar telefonunuzdan çıkmaz',
        ],
    },
    // Dünya kutuları: ayrı widget'lardır; ekli kutular ve ana sayfa değişmez.
    {
        id: 'dunya-kutusu',
        platformlar: ['android', 'ios'],
        surum: '0.93.0',
        tarih: '2026-12-29',
        baslik: 'Vakit dünyayı dolaşıp size geliyor',
        aciklama:
            'Telefonunuzun ana ekranına ekleyebileceğiniz yeni kutuda, vaktin dünyada nereye ulaştığını ve size ne kadar kaldığını görürsünüz.',
        detayAciklama:
            'Geniş ve büyük boyda "Kıldım" düğmesi de vardır. Telefonunuzun ana ekranına uzun basın, kutu ekleme bölümünde Namaz Akışı\'nı seçip size uyan boyu ekleyin.',
        ikon: 'globe-asia',
        kartGoster: true,
    },
    {
        id: 'yaninda-anlar',
        platformlar: ['android', 'ios'],
        surum: '0.88.0',
        tarih: '2026-12-26',
        baslik: 'Yolda, sahurda ve kıblede yanınızda',
        aciklama:
            'Başka şehirde vaktin ne kadar değiştiğini söyler, sahurda teheccüdü hatırlatır, kıbleye baktığınızda bekler.',
        ikon: 'moon',
        kartGoster: true,
        detaylar: [
            'Başka şehre gittiğinizde sıradaki vaktin evinizdeki saatten ne kadar farklı olduğunu görürsünüz',
            'Sahur bildiriminden teheccüdün nasıl kılındığını açabilir, kıldığınızı kaydedebilirsiniz',
            'Sahurdan sonra sabah vakti girince sessiz bir hatırlatma gelir',
            'Kıbleye baktıktan sonra gelen ara hatırlatma 10 dakika bekler ve sessiz gelir',
        ],
    },
    // Kılınıp işaretlenmeyen vakit: ertesi gün öğleye kadar süre, sabah kartı, sessiz gece sorusu.
    {
        id: 'dun-eksik-sorusu',
        platformlar: ['android', 'ios'],
        surum: '0.82.0',
        tarih: '2026-12-25',
        baslik: 'İşaretlemeyi unuttuğunuz vakit serinizi bozmaz',
        aciklama:
            'Kıldığınız ama işaretlemediğiniz vakti ertesi gün öğle girene kadar işaretleyebilirsiniz. Seriniz o zamana kadar bekler.',
        detayAciklama:
            'Dünden eksik bir vakit kaldıysa sabah ana ekranda sorarız; "Kıldım" demeniz yeter. Seri sayınızın yanındaki kum saati, dünün hâlâ işaretlenebildiğini gösterir.',
        ikon: 'hourglass-half',
        hedefSayfa: 'Hatirlatmalar',
        ctaEtiketi: 'Hatırlatmaları açın',
        sozlukten: (s) => ({ baslik: s.bildirim.geceSorusu.baslik, aciklama: s.bildirim.gunSonu.govde, detayAciklama: s.hatirlatma.gunSonu.geceSorusuOzet }),
        kartGoster: false,
        detaylar: [
            'Son yatsı hatırlatmasından sonra "Yatsıyı kıldın mı?" diye bir kez, sessizce sorarız. Hatırlatmalar sayfasından kapatabilirsiniz',
            'Öğle girdikten sonra işaretlediğiniz vakit kaydınıza ve kaza defterinize işlenir, seriye sayılmaz',
        ],
    },
    // Resimli bildirimin iPhone karşılığı: resim sistem bildiriminin ekidir.
    {
        id: 'resimli-bildirim-ios',
        platformlar: ['ios'],
        surum: '0.87.0',
        tarih: '2026-12-26',
        baslik: 'Bildirimleriniz vaktin gökyüzüyle geliyor',
        aciklama:
            'Bildirimin yanında o vaktin gökyüzü durur. Basılı tutunca kart açılır, asıl haber büyük yazılır.',
        detayAciklama: 'Vakit girişi, hatırlatma, cuma, sahur ve gün sonu bildirimleri aynı düzeni kullanır.',
        ikon: 'image',
        kartGoster: false,
        detaylar: [
            'Bildirime basılı tutunca resim büyür, "Kıldım" düğmesi altında durur',
            'Beş vakit, cuma ve sahur için yüzlerce kısa söz var; bildiriminiz her gün başka bir sözle gelir',
        ],
    },
    // Resimli bildirim kartı: bütün bildirimlerin ortak görünüşü.
    {
        id: 'resimli-bildirim',
        platformlar: ['android'],
        surum: '0.84.0',
        tarih: '2026-12-25',
        baslik: 'Bildirimleriniz vaktin gökyüzüyle geliyor',
        aciklama:
            'Her bildirimde vaktin adı ve kalan süre büyük yazılır, yanında o vaktin gökyüzü durur. Ne olduğunu okumadan anlarsınız.',
        detayAciklama:
            'Hatırlatmalar, vakit girişi, cuma, sahur, iftar, cami ve geri sayım bildirimleri aynı düzeni kullanır.',
        ikon: 'image',
        kartGoster: false,
        detaylar: [
            'Kapalıyken yalnız iki kısa satır görünür; ayet ve hadis bildirimi açınca okunur',
            'Vakit çıkarken güneş alçalır, alttaki çubuk vaktin ne kadarının kaldığını gösterir',
            'Beş vakit, cuma, sahur ve iftar için bin kısa söz var; bildiriminiz her gün başka bir sözle gelir',
        ],
    },
    {
        id: 'bayram-teravih-tesrik',
        platformlar: ['android', 'ios'],
        surum: '0.82.0',
        tarih: '2026-12-25',
        baslik: 'Bayram namazı, teravih ve teşrik tekbiri vaktinde karşınızda',
        aciklama: 'Günü gelince ana ekranda görünürler. Dokununca nasıl kılındığını ya da ne söylendiğini görürsünüz.',
        ikon: 'moon',
        hedefSayfa: 'Hatirlatmalar',
        sozlukten: (s) => ({
            baslik: [s.ozelGun.bayramNamazi, s.rehber.sayfa.namaz.teravih, s.ozelGun.tesrik].join(s.kaza.defter.listeAyirici),
            aciklama: s.ozelGun.duyuru,
        }),
        detaylar: [
            'Bayram namazının saati arefe ikindisinden itibaren, bulunduğunuz yere göre görünür',
            'Kurban Bayramı’nda “Kıldım” dedikten sonra teşrik tekbirinin sözleri ve sesi öne gelir',
            'Türkiye takvimini kullanıyorsanız bildirimi de gelir; Hatırlatmalar sayfasından kapatabilirsiniz',
        ],
    },
    // 3B namaz rehberi: öbür dillerde duyuru rehberin kendi sözlüğünden kurulur.
    {
        id: 'namaz-rehberi',
        platformlar: ['android', 'ios'],
        surum: '0.96.0',
        tarih: '2026-12-30',
        baslik: 'Namazınızı niyetten selama adım adım izleyin',
        aciklama:
            'Namaz rehberi kılacağınız namazla açılır: kaç rekât, nerede ne okunur, nasıl okunur, anlamı ne. Her hareketi üç boyutlu figür gösterir.',
        detayAciklama:
            'Beş vaktin yanında vitir, cuma, teravih, bayram, cenaze, nafile namazlar ve namaz sonrası tesbihat da var.',
        ikon: 'pray',
        hedefSayfa: 'NamazRehberi',
        ctaEtiketi: 'Rehberi açın',
        sozlukten: (s) => ({ baslik: s.rehber.baslik, aciklama: s.rehber.duyuru, detayAciklama: s.rehber.ozet, ctaEtiketi: s.rehber.baslik }),
        kartGoster: true,
        detaylar: [
            'Tek başına mı, imamla mı kılıyorsunuz, cemaate geç mi yetiştiniz? Resimden seçip “Başla”ya dokunun; geç yetişen kendi başına kaç rekât kılacağını hemen görür',
            'Alttaki duruş resimlerini kaydırın: figür parmağınızın hızında namaz kılar, bıraktığınız harekette durur. Durunca başa, ellere ve ayaklara yakından bakabilirsiniz',
            'Namazda yanıldıysanız “Yanıldım”a dokunun: o anda olabilecek yanılmalar en üstte çıkar',
            'Tesbihatta figür 33’lük zikirleri tesbihle sayar; dilerseniz parmakla sayana geçin. Vakti kıldığınızı işaretleyince ana ekrandaki bağlantı tesbihatı açar',
            'Oynatınca Fâtiha ve sûreleri hafız, duaları yapay ses okur; ses tek dokunuşla kapanır. Dilerseniz yalnız kulaklığınızdan gelir',
            'Bakışın, ellerin ve ayakların yönünü gösteren işaretleri açıp kapatabilirsiniz',
        ],
    },
    // Cemaatle kıldım: Kıldım'a basılı tutma (tek dokunuş tek başına kalır), +3 ek puan, aylık sayı.
    {
        id: 'cemaatle-kildim',
        platformlar: ['android', 'ios'],
        surum: '0.77.0',
        tarih: '2026-12-09',
        baslik: 'Cemaatle kıldığınızı işaretleyin',
        aciklama:
            'Ana ekrandaki düğmeye dokunmak bugünkü gibi işaretler. Cemaatle kıldıysanız düğmeyi yarım saniye basılı tutun.',
        detayAciklama:
            'Cemaatle kılınan vakit 5 yerine 8 puan kazandırır. Yanlış işaretlediyseniz kılınmış düğmeyi yeniden basılı tutun; dokunmak işareti bugünkü gibi kaldırır. Kaç vakti cemaatle kıldığınız İlerleme ekranında aylık olarak görünür.',
        ikon: 'users',
        kartGoster: false,
        detaylar: [
            'Bildirim, saat ve widget\'tan "Kıldım" tek başına kaydeder',
            'Uygulama camide olduğunuzu bilse de kendiliğinden işaretlemez, yalnız hatırlatır',
        ],
    },
    // Oruç günleri ve sahura kaldırma (#426) — varsayılan kapalı; Ramazan'dan önce ana ekranda tek dokunuşla açılır.
    {
        id: 'oruc-sahur',
        platformlar: ['android', 'ios'],
        surum: '0.76.0',
        tarih: '2026-12-08',
        baslik: 'Oruç günlerinizde sizi sahura kaldıralım',
        aciklama:
            'Ramazan, her hafta pazartesi ve perşembe ya da takvimden seçtiğiniz günler: oruç tutacağınız sabahlarda imsaktan önce uyandırırız.',
        detayAciklama:
            'Ayarlar › Hatırlatmalar › "Oruç ve sahur"da oruç günlerinizi seçin. Ramazan günleri kendiliğinden gelir; kaza ya da adak orucu için takvimden tek tek gün ekleyebilir, otomatik bir günü dokunarak o hafta için çıkarabilirsiniz. Uyandırma imsaktan ne kadar önce gelsin, kaç kez tekrarlansın ve sesli okunsun mu, siz seçersiniz. Bayram günlerine hatırlatma kurulmaz.',
        ikon: 'cloud-moon',
        hedefSayfa: 'OrucAyarlari',
        ctaEtiketi: 'Günlerinizi seçin',
        kartGoster: false,
        detaylar: [
            'Bildirimde niyetin imsaktan önce edilmesi hatırlatılır',
            'Yalnız cuma günü tutulan nafile oruçta bilgi notu çıkar',
            'Özel günlerinizde sahur hatırlatması susar',
        ],
    },
    // Takvim çakışması uyarısı (#291) + ortak model (PR-C) + sayılan takvim seçimi — varsayılan kapalı, açık rıza ile açılır.
    {
        id: 'takvim-cakismasi-uyarisi',
        platformlar: ['android', 'ios'],
        surum: '0.74.0',
        tarih: '2026-12-04',
        baslik: 'Toplantı vakte denk gelirse haber verelim',
        aciklama:
            'Takviminizdeki bir etkinlik bir namaz vaktinin sonunu kaplıyorsa, etkinlik başlamadan önce "toplantıdan önce kılın" diye uyaralım. Hangi takvimlerin sayılacağını siz seçersiniz.',
        detayAciklama:
            'Ayarlar › Hatırlatmalar › "Toplantı çakışırsa"yı açtığınızda, bir etkinlik bittiğinde vaktin çıkmasına 10 dakikadan az kalıyorsa etkinlikten önce uyarılırsınız; vakti baştan sona kaplayan etkinliklerde ara verip kılmayı planlamanız için haber verilir. En fazla üç hatırlatma kurabilir, etkinlik başlayana kadar tekrarlatabilirsiniz; namazı kıldığınızda kalanlar iptal edilir. "Sayılan takvimler" satırından telefonunuzdaki takvimlerden hangilerinin uyarı üreteceğini seçersiniz; her takvimin yanında önümüzdeki 7 günde kaç etkinliğin sayılacağı yazar. Sonradan eklediğiniz takvimler kendiliğinden sayılır. Özellik varsayılan olarak kapalıdır ve açarken nelerin okunduğunu açıkça gösteririz: takviminiz yalnızca bu cihazda okunur, hiçbir yere gönderilmez ve saklanmaz.',
        ikon: 'calendar-times',
        hedefSayfa: 'TakvimCakismaAyarlari',
        ctaEtiketi: 'İnceleyin',
        kartGoster: false,
        detaylar: [
            'Aile, ekip ya da abone olunan takvimleri saymayabilirsiniz',
            'Etkinlik adı varsayılan olarak bildirimde görünmez; isterseniz açabilirsiniz',
            'Etkinlik adı sesli okumada ve alarm ekranında hiçbir zaman yer almaz',
            'Tüm gün etkinlikleri ve "meşgul değil" işaretli etkinlikler sayılmaz',
            'İkindide güneşin sararmasından (kerahat) önceki an esas alınır',
        ],
    },
    {
        id: 'ilerleme-gecmis-aylar',
        platformlar: ['android', 'ios'],
        surum: '0.74.0',
        tarih: '2026-12-04',
        baslik: 'Geçmiş aylarınıza dönüp bakın',
        aciklama:
            'İlerleme ekranında gök panelini yana kaydırarak ya da oklara dokunarak önceki ayların namazlarını görebilirsiniz.',
        detayAciklama:
            'Aylık kılma oranı da seçtiğiniz aya geçer. "Bu ay" ile bugüne dönersiniz.',
        ikon: 'calendar-alt',
    },
    {
        id: 'ileriki-gunlerin-vakitleri',
        platformlar: ['android', 'ios'],
        surum: '0.73.0',
        tarih: '2026-12-04',
        baslik: 'İleriki günlerin vakitlerine bakın',
        aciklama:
            'Ana ekranı sola kaydırarak ya da tarihe dokunarak önümüzdeki 30 günün namaz vakitlerini görebilirsiniz.',
        detayAciklama:
            'İleriki günlerde vakitler yalnız bilgi içindir; vakti girmemiş bir namaz işaretlenemez.',
        ikon: 'calendar-day',
    },
    // iPhone'da bildirim sesi seçimi. Android'in öğesi ('vakit-girdi-sesi-ve-kendi-dosyaniz')
    // sistem ses seçicisini, titreşimi ve sonuna kadar
    // çalan sesi anlatır — iPhone'da üçü de yok; yol farklı olduğundan iki öğe (günün ayeti
    // öğeleriyle aynı gerekçe). Yetenek: kendi dosyanızı ekleyen native ikili.
    {
        id: 'ios-bildirim-sesi-secimi',
        platformlar: ['ios'],
        surum: '0.72.0',
        tarih: '2026-11-07',
        baslik: 'Hatırlatma sesini siz seçin',
        aciklama:
            '"Vakit çıkmadan" hatırlatmaları ve vakit bildirimleri için uygulamanın seslerinden birini seçebilir ya da kendi ses dosyanızı ekleyebilirsiniz.',
        detayAciklama:
            'Bir hatırlatma adımının ayarlarında ya da Hatırlatmalar > Vakit girince sayfasında ses satırına dokunduğunuzda liste açılır: uygulamanın sesi, dört yeni ses ve eklediğiniz dosyalar. Her sesi seçmeden önce dinleyebilirsiniz. "Kendi dosyanızdan seçin" ile telefonunuzdaki bir ses dosyasını, örneğin bir ezan kaydını ekleyebilirsiniz; bildirim sesi en çok 30 saniye çaldığı için daha uzun bir dosyanın ilk 30 saniyesi kullanılır. Eklediğiniz sesleri listeden silebilirsiniz.',
        ikon: 'music',
        hedefSayfa: 'MuhafizAyarlari',
        ctaEtiketi: 'Sesinizi seçin',
        kartGoster: true,
        yetenek: 'iosSesDosyasi',
        detaylar: [
            'Her hatırlatma adımı ve her vakit için ayrı ses',
            'Dört yeni ses: Sakin zil, İki ton, Damla ve Sabah',
            'Kendi ses dosyanız: MP3, M4A ya da WAV',
            'Seçmeden önce dinleyin; dilediğinizde varsayılana dönün',
        ],
    },
    // Günün ayeti (#380 widget, #381 duvar kâğıdı). Duvar kâğıdı platforma göre farklı
    // olduğundan iki öğe: Android'de uygulama değiştirir, iPhone'da Kısayollar rehberi.
    {
        id: 'gunun-ayeti-android',
        platformlar: ['android'],
        surum: '0.98.0',
        tarih: '2026-12-30',
        baslik: 'Günün ayeti ana ekranınızda',
        aciklama:
            'Her gün imsakta değişen bir ayeti ve mealini ana ekranınıza widget olarak ekleyebilir, isterseniz kilit ekranınızın duvar kâğıdı yapabilirsiniz.',
        detayAciklama:
            "Widget, duvar kâğıdı ve uygulamadaki \"Günün ayeti\" sayfası aynı ayeti gösterir. Arapça metin Tanzil Projesi'nden, mealler QuranEnc'ten değiştirilmeden alınır.",
        ikon: 'book-open',
        hedefSayfa: 'GununAyeti',
        ctaEtiketi: 'Günün ayetini açın',
        detaylar: [
            'Ayetin ne sıklıkta değişeceğini siz seçersiniz: günde bir, her vakitte ya da birkaç saatte bir.',
            'Ayetin yanında ya da yerine kısa, kaynaklı bir bilgi de gösterebilirsiniz: ayet, bilgi, ikisi birden ya da sırayla. "Bunu biliyor muydunuz?" satırı ana sayfada da durur.',
            'Ana ekranınıza üç ayrı widget ekleyebilirsiniz: yalnız ayet, yalnız "Bunu biliyor muydunuz?" ya da ikisi bir arada.',
            'Namazda, camide, cuma vaktinde, iftarda ve bayramda duvar kâğıdı o ana uygun bir sahneye ve ayete geçer.',
            'Meal hiçbir boyutta kesilmez; sığmadığı gün widget okumak için dokunmanızı ister.',
            'Duvar kâğıdının görünümünü siz seçersiniz: vakte göre değişen gökyüzü, kendi fotoğrafınız, yazı tipi ve süs. Duvar kâğıdında Arapça metin isteğe bağlıdır ve başta kapalıdır.',
            'Kilit ekranınızdaki saatin yerini ölçüp ayetin ve süslerin saatin altında kalmamasını sağlayabilirsiniz.',
            'Ayeti metin ya da görsel olarak paylaşabilirsiniz. Görselin arka planını siz seçersiniz: sahneler, gökyüzü renkleri ya da kendi fotoğrafınız. Instagram, WhatsApp ve Facebook hikâyelerine tam oturur.',
        ],
    },
    {
        id: 'gunun-ayeti-ios',
        platformlar: ['ios'],
        yetenek: 'iosWidget',
        surum: '0.98.0',
        tarih: '2026-12-30',
        baslik: 'Günün ayeti ana ekranınızda',
        aciklama:
            'Her gün imsakta değişen bir ayeti ve mealini ana ekranınıza ve kilit ekranınıza widget olarak ekleyebilirsiniz.',
        detayAciklama:
            "Widget ve uygulamadaki \"Günün ayeti\" sayfası aynı ayeti gösterir. Arapça metin Tanzil Projesi'nden, mealler QuranEnc'ten değiştirilmeden alınır.",
        ikon: 'book-open',
        hedefSayfa: 'GununAyeti',
        ctaEtiketi: 'Günün ayetini açın',
        detaylar: [
            'Ayetin ne sıklıkta değişeceğini siz seçersiniz: günde bir, her vakitte ya da birkaç saatte bir.',
            'Ayetin yanında ya da yerine kısa, kaynaklı bir bilgi de gösterebilirsiniz: ayet, bilgi, ikisi birden ya da sırayla. "Bunu biliyor muydunuz?" satırı ana sayfada da durur.',
            'Ana ekranınıza üç ayrı widget ekleyebilirsiniz: yalnız ayet, yalnız "Bunu biliyor muydunuz?" ya da ikisi bir arada.',
            'Meal hiçbir boyutta kesilmez; sığmadığı gün widget okumak için dokunmanızı ister.',
            'Kısayollar uygulamasıyla günün ayetini her sabah duvar kâğıdınız yapabilirsiniz; adımlar uygulamada anlatılır. Duvar kâğıdının görünümünü siz seçersiniz: vakte göre değişen gökyüzü, kendi fotoğrafınız, yazı tipi ve süs.',
            'Kilit ekranınızdaki saatin yerini ölçüp ayetin ve süslerin saatin altında kalmamasını sağlayabilirsiniz.',
            'Ayeti metin ya da görsel olarak paylaşabilirsiniz. Görselin arka planını siz seçersiniz: sahneler, gökyüzü renkleri ya da kendi fotoğrafınız. Instagram, WhatsApp ve Facebook hikâyelerine tam oturur.',
        ],
    },
    // Arayüz dili: 78 dil (Türkçe dışındakiler beta) ve dil seçici (spec 2026-10-24 §9).
    {
        id: 'uygulama-dili',
        platformlar: ['android', 'ios'],
        surum: '0.71.0',
        tarih: '2026-10-24',
        baslik: 'Uygulama 78 dilde',
        aciklama: 'Ayarlar › Dil bölümünden 78 dilden birini seçebilirsiniz. Bildirimler, sesli okuma ve widget da seçtiğiniz dilde olur.',
        detayAciklama:
            'Telefonunuzun dili bu dillerden biriyse uygulama kendiliğinden o dilde açılır. "Cihazın dili" seçeneğiyle ya da listeden başka bir dil seçerek istediğiniz zaman değiştirebilirsiniz. Arapça, Urduca ve Farsça gibi dillerde ekran sağdan sola dizilir.',
        ikon: 'language',
        hedefSayfa: 'DilAyarlari',
        ctaEtiketi: 'Dil ayarını açın',
        detaylar: [
            'Türkçe dışındaki çeviriler beta aşamasındadır.',
            'Dil, namaz vakitlerinin hesabını değiştirmez.',
            'Türkçe dışındaki dillerde ayetler QuranEnc mealiyle gösterilir; hadisler gösterilmez.',
        ],
    },
    // Dünya geneli konum + ülkeye göre hesap yöntemi (spec 2026-10-24).
    {
        id: 'dunya-konum-hesap-yontemi',
        platformlar: ['android', 'ios'],
        surum: '0.71.0',
        tarih: '2026-10-24',
        baslik: 'Dünyanın her yerinde doğru vakit',
        aciklama:
            'Türkiye dışındaki bir şehri de seçebilirsiniz. Vakitler o ülkenin camilerinin uyduğu takvime göre hesaplanır.',
        detayAciklama:
            'Başka bir ülkeye gittiğinizde uygulama o ülkenin takvimini bir kez önerir ve bugünkü vakitleri yan yana gösterir. Siz onaylamadan yöntem değişmez.',
        ikon: 'globe-europe',
        hedefSayfa: 'HesapYontemiAyarlari',
        ctaEtiketi: 'Hesap yöntemini görün',
        detaylar: [
            'Konum ayarında "Başka bir ülke"yi seçip 34 binden fazla şehir arasından arayabilirsiniz; internet gerekmez.',
            'Malezya, Endonezya, Suudi Arabistan, Mısır, Pakistan ve daha birçok ülkede oradaki camilerin uyduğu takvim kullanılır.',
            'Ana ekrandaki yöntem çipine dokunarak hangi takvimin kullanıldığını görebilir, isterseniz ikindi vaktini ve her vakti dakika dakika camiye göre ayarlayabilirsiniz.',
            'Türkiye\'deki vakitler Diyanet takvimiyle aynı kalır.',
        ],
    },
    // Samimiyet: "Kılındı" yerine dua, günün selamı, saat ailesiyle aynı vakit simgeleri.
    {
        id: 'samimiyet-kabul-olsun',
        platformlar: ['android', 'ios'],
        surum: '0.70.0',
        tarih: '2026-10-22',
        baslik: 'Allah kabul etsin',
        aciklama:
            'Namazı işaretlediğinizde "Allah kabul etsin" yazar. Cuma, kandil, bayram ve Ramazan günlerinde başlıkta kısa bir selam görürsünüz.',
        detayAciklama:
            'Kıldım düğmesi, saat ve sesli asistan aynı duayı söyler; beş vakti tamamladığınız gün kısa bir kart çıkar. Kandil ve bayram günleri Diyanet takviminden alınır. Her vaktin simgesi saatinizdekiyle aynıdır.',
        detaylar: [
            'Kıldım sonrası "Allah kabul etsin" — sabah ve yatsıda kısa selam',
            'Beş vakit tamam olunca kısa bir dua kartı',
            'Cuma, kandil, bayram ve Ramazan selamı (Diyanet takvimi)',
            'Her vakte ayrı, saatinizle aynı simge',
        ],
        ikon: 'pray',
    },
    // Cihazlar arası eşitleme (#288). Yalnız Android: Drive yetkisi yerleşik Google
    // hesabı onayıyla alınır. iOS'ta iCloud yolu ayrı bayrağa bağlı (app.json'da açık, cihazda denenmedi); duyurusu yok.
    {
        id: 'cihazlar-arasi-esitleme-drive',
        platformlar: ['android'],
        surum: '0.69.0',
        tarih: '2026-10-22',
        baslik: 'Verileriniz tüm cihazlarınızda',
        aciklama:
            'Kıldığınız namazları, seri ve kaza defterinizi kendi Google Drive alanınızda saklayıp diğer telefonunuz ya da tabletinizle eşitleyebilirsiniz. Veriler sizin belirlediğiniz parolayla şifrelenir.',
        detayAciklama:
            'Google hesabınızı bir dokunuşla bağlarsınız; uygulama yalnız Drive\'daki kendi gizli klasörünü görür, dosyalarınıza erişemez. Verileriniz telefondan çıkmadan önce sizin parolanızla şifrelenir; parolayı biz de bilmeyiz, bu yüzden unutmamanız önemlidir. Bir namazı işaretlediğinizde hemen eşitlenir; isterseniz saatte ya da günde bir, yalnız Wi-Fi’de veya yalnız şarjdayken eşitlenmesini seçebilirsiniz. Güç tasarrufu açıkken eşitleme şarjı bekler. İki cihazda işaretlediğiniz namazlar birleştirilir, hiçbiri silinmez.',
        detaylar: [
            'Google hesabıyla tek dokunuşta bağlanma',
            'Uçtan uca şifreleme: parola yalnız sizde',
            'Drive\'da görünmeyen, yalnız uygulamaya ait klasör',
            'Kılınan namazlar, seri ve kaza defteri birleştirilir',
            'Sıklığı, Wi-Fi ve şarj koşulunu siz seçersiniz',
            'İstediğiniz an bağlantıyı kesebilirsiniz',
        ],
        ikon: 'sync-alt',
        hedefSayfa: 'EsitlemeAyarlari',
        ctaEtiketi: 'Eşitlemeyi açın',
        kartGoster: true,
        // Google Play hizmetleri olmayan cihazda (Huawei vb.) Drive kartı görünmez → duyuru da yok.
        yetenek: 'googleDrive',
    },
    // Cihaz ağı: telefon ↔ tablet "Kıldım" eşitlemesi (olay günlüğü, yerel ağ).
    {
        id: 'cihaz-agi-tablet',
        platformlar: ['android', 'ios'],
        surum: '0.60.0',
        tarih: '2026-10-21',
        baslik: 'Telefon ve tablet birlikte',
        aciklama:
            'Tabletinizi telefonunuza ekleyin: birinde işaretlediğiniz namaz öbürüne de geçer. Hesap yok, sunucu yok; yalnız evinizin Wi-Fi ağı.',
        detayAciklama:
            'Cihazlarım › Tablet ya da telefon ekleyin: bir cihazda kod gösterin, öbüründe okutun; iki ekranda da onay istenir. Aynı Wi-Fi’de ve iki cihazda da uygulama açıkken namaz hemen geçer; değilse ikisi bir sonraki kez birlikte açık olduğunda.',
        detaylar: [
            'İki ekranda onaylı, şifreli eşleştirme',
            'Kıldım her iki cihazda da işaretlenir',
            'İstediğiniz an iki taraftan da kaldırın',
        ],
        ikon: 'tablet-alt',
        hedefSayfa: 'CihazEkle',
        ctaEtiketi: 'Cihaz ekleyin',
    },
    // Televizyon: telefondan konum aktarma (kare kod / 7 haneli kod, 0.55) + cihaz ağı v2:
    // şifreli TV eşitlemesi ve Cihazlarım (0.65). 7 haneli kod Türkiye'ye özgüdür: o madde
    // yalnız Türkçede durur, çevirilerde anlatılmaz (nöbetçi `yeniOzellikDili.test.ts`).
    {
        id: 'cihaz-agi-tv-esitleme',
        oncekiIdler: ['televizyona-konum-aktarma'],
        platformlar: ['android', 'ios'],
        surum: '0.101.0',
        tarih: '2026-12-31',
        baslik: 'TV: Birlikte kılalım',
        aciklama:
            'TV’de şehrinizi telefonsuz seçin, vakitler gökyüzüyle birlikte görünsün. Evdekileri namaza çağırmak için “Birlikte kılalım” geri sayımını başlatın, namaz rehberini büyük ekranda açın.',
        detayAciklama:
            'İsterseniz TV’yi telefonunuza da bağlayın: kıldığınız namazları bilir, vakit daralırken kılmadıysanız ekranın altında sessiz bir bant gösterir. Telefon ile TV, ilk eşleştirmede birbirini onaylar: telefonunuzda TV’nin adını görür, TV’de kumandayla “Ekleyin”e basarsınız. Sonrası şifrelidir ve yalnız evinizin Wi-Fi ağında gider. TV’de durumunuzun sayılması varsayılan olarak kapalıdır; açmazsanız TV yalnız vakitleri gösterir. Ramazan’da iftar ve sahur sayacı, cuma günü cuma kartı da büyük ekranda görünür.',
        detaylar: [
            'Namaz rehberi, köşede duran küçük vakit penceresi ve dört farklı görünüm',
            'Film açmadan önce bitince vakte ne kalacağını görün, Ramazan imsakiyesine ve kıble yönüne ekrandan bakın',
            'TV’deki kare kodu okutun, vakitler şehrinize göre görünsün; Wi-Fi ya da kamera yoksa 7 haneli kodu girin',
            'Telefonda ve TV’de çift onaylı eşleştirme',
            'Bilgiler şifreli, yalnız ev ağınızda',
            'Vakit daralınca TV’de sessiz hatırlatma bandı',
            'Ramazan’da iftar ve sahur sayacı, cuma günü cuma kartı',
            'TV’yi istediğiniz an iki taraftan da kaldırın',
        ],
        ikon: 'tv',
        hedefSayfa: 'Cihazlarim',
        ctaEtiketi: 'Cihazlarımı açın',
    },
    // Android'de bildirim sesi: adım başına ses + titreşim (0.24, 0.25) ve vakit girdi
    // bildirimine vakit başına ses + kendi ses dosyanız, ezan kaydı dahil (0.64). Yetenek:
    // kendi dosyanızı ekleyen native ikili. Titreşim maddesi yalnız Türkçede durur.
    {
        id: 'vakit-girdi-sesi-ve-kendi-dosyaniz',
        oncekiIdler: ['muhafiz-titresim-kanali', 'muhafiz-bildirim-sesi-secimi'],
        platformlar: ['android'],
        surum: '0.64.0',
        tarih: '2026-10-21',
        baslik: 'Vakit girince kendi sesiniz çalsın',
        aciklama:
            'Her vakit için bildirim sesini ayrı seçin; telefonunuzdaki bir ses dosyasını, örneğin sevdiğiniz bir ezan kaydını da ekleyebilirsiniz.',
        detayAciklama:
            'Hatırlatmalar > Vakit girince sayfasında açık her vaktin altında ses satırı var. Telefonun seslerinden seçebilir ya da kendi dosyanızı ekleyebilirsiniz. Eklediğiniz dosya telefonunuzun Bildirimler klasörüne kopyalanır; asıl dosyayı silseniz de ses çalmaya devam eder. Aynı yol "Vakit çıkmadan" hatırlatmalarında da var.',
        detaylar: [
            'Sabah, öğle, ikindi, akşam ve yatsı için ayrı ses',
            'Kendi ses dosyanız: MP3, M4A, OGG ya da WAV',
            'Seçtiğiniz ses bildirim gelince çalar, bildirimi kapatınca susar',
            '"Vakit çıkmadan" hatırlatmalarında da kendi dosyanızı seçebilirsiniz',
            '"Vakit çıkmadan" hatırlatmalarında her adımın titreşimini ayrıca açabilirsiniz',
        ],
        ikon: 'music',
        hedefSayfa: 'VakitGirinceAyarlari',
        ctaEtiketi: 'Ses seçin',
        kartGoster: true,
        yetenek: 'sesDosyasi',
    },
    // iPhone "Namazda sessiz" — Odak + Kısayollar rehberi (Android'de Camideyim + Namaz modu var).
    {
        id: 'ios-namazda-sessiz-odak',
        platformlar: ['ios'],
        surum: '0.55.0',
        tarih: '2026-10-20',
        baslik: 'Camide telefonunuz sessize geçsin',
        aciklama:
            'Namaz odağını bir kez kurun: camiye ya da kendi belirlediğiniz bir yere varınca iPhone sessize geçer, ayrılınca eski hâline döner.',
        detayAciklama:
            'iPhone sessize almayı yalnız Odak ile yapar; uygulama bunu kendisi açamaz. Ayarlar > Namazda sessiz sayfası üç kısa adımda yol gösterir: Namaz odağını oluşturun, yakınınızdaki caminin adıyla konum ekleyin, isterseniz Kısayollar ile vakit girdikten sonraki dakikalarda da açılsın. Namaz odağı açıkken hatırlatmalarımız ses çıkarmadan ve ekranı yakmadan gelir.',
        detaylar: [
            'Camiye varınca açılan, çıkınca kapanan Namaz odağı',
            'Yakınınızdaki camiler listede, adına dokunup Haritalar’da görün',
            'Ev, iş ya da başka bir yer için de aynı yol',
            'Kısayollar ile vakit girdikten sonraki dakikalarda sessiz',
            'Odak açıkken hatırlatmalar sessiz gelir, hiçbiri kaybolmaz',
        ],
        ikon: 'volume-mute',
        hedefSayfa: 'CamideyimAyarlari',
        ctaEtiketi: 'Kurulumu açın',
        kartGoster: true,
    },
    // Kıble ekranı: kendi kamera görünümümüz + 3B pusula (Google kıble bulucu kaldırıldı).
    {
        id: 'kible-kamera-ve-3b-pusula',
        platformlar: ['android', 'ios'],
        surum: '0.52.0',
        tarih: '2026-10-19',
        baslik: 'Kıbleyi kamerayla bulun',
        aciklama:
            'Kıble sekmesinde telefonunuzu dik tutup kamerayla çevrenize bakın: Kâbe işareti kıble yönünde belirir, yanında Kâbe’ye uzaklığınız yazar. Pusula açılır açılmaz döner ve titremeden akar.',
        detayAciklama:
            'Kamera görünümünde Kâbe işareti ekranın dışındaysa kenardaki ok hangi yöne döneceğinizi gösterir; işaret ortadaki halkaya oturunca halka yeşile döner ve telefon bir kez titrer. İnternet gerekmez, görüntü kaydedilmez. Kamerasız Pusula görünümünde telefonu düz tuttuğunuzda klasik pusula görürsünüz; dikleştirdikçe pusula ufka yatar ve Kâbe küpü kıble yönünde ayağa kalkar. Yön kayıyorsa telefonunuzu havada 8 çizer gibi birkaç kez hareket ettirin. Ekran okuyucu açıksa yön "Kıble 30° sağınızda" diye okunur.',
        detaylar: [
            'Kamerada Kâbe işareti ve Kâbe’ye uzaklık',
            'Ekran dışındaysa "sağa/sola dönün" okları',
            'Hizalanınca yeşil halka ve tek titreşim',
            'Telefonu dikleştirince ufka yatan 3B pusula',
            'Açılır açılmaz çalışan, titremeyen pusula',
            'İnternetsiz; görüntü kaydedilmez',
        ],
        ikon: 'kaaba',
    },
    // Sade tasarım (Dalga 2 + 3 + 4). Bugünkü kullanıcıya anlamlı olanı söyler.
    {
        id: 'sade-kurulum-ve-ana-ekran',
        platformlar: ['android', 'ios'],
        surum: '0.50.0',
        tarih: '2026-10-19',
        baslik: 'Daha sade uygulama',
        aciklama:
            'Daha az bildirim, gece sessiz saatler ve tüm hatırlatmalar tek sayfada. Sekmeler: Bugün, Kıble, Kaza, İlerleme, Ayarlar.',
        detayAciklama:
            'Ayarlar üç grupta toplanır: Namaz, Ekran ve cihazlar, Hesap. Hatırlatmalar sayfasında en üstte "Ne kadar hatırlatalım?" sorusu var; altında her hatırlatma tek satır ve bir anahtar: vakit girince, vakit çıkmadan, gece sessiz saatler, cuma, camiye gitme vakti, yatmadan önce, toplantı çakışırsa, nafile, Ramazan, günü tamamlamadıysam ve özel gün. Normal düzey vakit başına üç hatırlatma gönderir ve telefonu titretir; sesli okuma yalnız siz açarsanız konuşur. Gece sessiz saatlerde (varsayılan 23:00 ile imsak arası) vakit çıkmadan hatırlatması gelmez; yatsı hatırlatmaları sessizlik başlamadan önce gelir, kurduğunuz sabah alarmı yine çalar. "Vakit çıkmadan" sayfasında her vakit için ayrı düzey seçebilirsiniz, örneğin akşam için Hafif. Hatırlatmalar sayfasındaki "Daha az bildirim" önerisiyle daha az bildirime tek dokunuşta geçebilir, isterseniz geri alabilirsiniz. Ayrıntılı ayar "Kendim ayarlayayım" altında durur. Sesli okuma ve alarm izni bir kez sorulur, tüm hatırlatmalarda geçerlidir. Ana ekranda uyarılar üst üste yığılmaz; "Kılındı olarak işaretle" düğmesine dokununca düğmede "Allah kabul etsin" yazar; yanlışlıkla işaretlediyseniz aynı düğmeye bir kez daha dokunarak geri alabilirsiniz. Kıble kendi sekmesinde; seri, kılma oranı ve rozetler tek "İlerleme" sekmesinde. Kaza defterinde kalan sayı ve vakit satırları öne çıktı; hedef, tempo, yeniden hesaplama ve geçmiş "Diğer" menüsünde. Vakitleri takvime ekledikten sonra ayar değiştirirseniz "Şimdi aktarın" bandı çıkar (bir sonraki aktarımınızdan itibaren).',
        detaylar: [
            'Tüm hatırlatmalar tek sayfada, her biri tek satır',
            'Gece sessiz saatler: 23:00 ile imsak arası hatırlatma gelmez, yatsı hatırlatması yatmadan önce gelir',
            'Kıble kendi sekmesinde; seri, kılma oranı ve rozetler "İlerleme"de',
        ],
        ikon: 'leaf',
        hedefSayfa: 'Hatirlatmalar',
        ctaEtiketi: 'Hatırlatmalara bakın',
        kartGoster: true,
    },
    // Wear OS saati (#281, #293, saat iş bölümü). Yalnız Android: Wear OS saati yalnız
    // Android telefonla eşleşir; Apple Watch ayrı duyurudur (yetenekli).
    {
        id: 'wear-kadran-yuzeyleri',
        oncekiIdler: ['wear-tesbihat', 'saat-is-bolumu'],
        platformlar: ['android'],
        surum: '0.106.0',
        tarih: '2027-01-01',
        baslik: 'Wear OS saatinizde Namaz Akışı',
        aciklama:
            'Galaxy Watch gibi Wear OS saatiniz vaktin gökyüzünü gösterir; bir dokunuşla "Kıldım" der, yanlışsa hemen geri alırsınız. Kıblede seccade yönü gösterir, tesbihatı bilekten sayarsınız.',
        detayAciklama:
            `Ana ekranda gökyüzü vakte göre değişir, kenardaki halka günün beş vaktini gösterir: kıldıklarınız parlak, kalanlar soluktur. Tacı ya da çerçeveyi çevirerek günün öteki vakitlerine bakabilirsiniz. "Bugün" ve "Sıradaki vakit" kutucukları aynı görünümdedir; "Kıldım" kutucukta da tek dokunuştur ve birkaç saniye geri alınabilir. Kıblede seccade Kâbe'ye döner, kaç derece döneceğinizi yazar; tam yönde ekran yeşile döner. Kadranınıza kalan süre, sıradaki namaz, bugün kılınanlar, kerahat ve tesbihat yuvalarını ekleyebilirsiniz. Destekleyen saatlerde "Namaz Akışı" kadranı hazır gelir: saatinizde kadrana uzun basıp seçmeniz yeter. Uyandırmanın ve sesli okumanın nerede duyulacağını Ayarlar > Akıllı saat'ten seçersiniz. Telefonunuz uzakta şarjdaysa hatırlatmayı saatiniz üstlenir, telefon boş odada bir kez çalıp susar; saatiniz şarjdaysa telefonunuz beklemeden hatırlatır.`,
        detaylar: [
            'Destekleyen saatlerde hazır "Namaz Akışı" kadranı: kadrana uzun basıp seçin',
            'Tek dokunuşla "Kıldım", hemen ardından "Geri al"',
            'Vaktin gökyüzü ve günün halkası; kutucuklar da aynı görünümde',
            'Kıblede dönülecek yön ve derece, tam yönde yeşil ekran ve titreşim',
            'Tesbihat: 33 · 33 · 33 + 1, dokunarak ya da tacı çevirerek',
            'Kadranda kalan süre, sıradaki namaz, bugün kılınanlar, kerahat ve tesbihat yuvaları',
            'Sessiz uyandırma bileğinizde; kapatmazsanız telefon yedek olarak çalar',
            'Saatten Namaz modu, "Camide misiniz?" yanıtı ve "Telefonda açın"',
        ],
        ikon: 'clock',
        hedefSayfa: 'SaatAyarlari',
        ctaEtiketi: 'Saat ayarlarını açın',
        kartGoster: true,
    },
    // Ortak hatırlatma modülü (plan 2026-10-17 + 2026-10-18): her hatırlatma yüzeyi aynı
    // ekranı ve aynı seçenekleri kullanır. Ses ve titreşim seçimi yalnız Android'de olduğu
    // için metin onlardan söz etmez (Android'e özgü duyuru: 'vakit-girdi-sesi-ve-kendi-dosyaniz').
    {
        id: 'ek-hatirlatmalar-ortak-takvim',
        oncekiIdler: ['birlesik-hatirlatma-modulu'],
        platformlar: ['android', 'ios'],
        surum: '0.40.0',
        tarih: '2026-10-18',
        baslik: 'Tüm hatırlatmalar aynı ekranda',
        aciklama:
            'Vakit çıkmadan, nafile, cuma, camiye gitme, yatış ve takvim hatırlatmaları aynı ekranı ve aynı seçenekleri kullanır: birden çok hatırlatma, tekrar ve sesli okuma.',
        detayAciklama:
            'Bir hatırlatmanın ayarı üç bölümden oluşur: ne zaman gelsin, nasıl uyarsın ve isteğe bağlı gelişmiş ayarlar (tekrar, sertlik). "Bildirim" ve "Sesli okuma" birbirinden bağımsız açılıp kapanır. Sesli okunan cümleyi her hatırlatmada kendiniz yazabilirsiniz: vakit adı ve dakika gibi parçaları dokunarak eklersiniz, "Dinle" ile nasıl okunacağını duyarsınız. "Vakit çıkmadan" dışındaki hatırlatmalarda cümleyi boş bırakırsanız hatırlatmanın kendi cümlesi okunur; "Vakit çıkmadan"da boş bırakılan adım sesli okumaz. Cuma, camiye gitme, yatış ve takvim uyarısında en fazla üç hatırlatma kurabilirsiniz; "Akışı önizle" hangi saatlerde hatırlatılacağınızı gösterir.',
        ikon: 'sliders-h',
        hedefSayfa: 'Hatirlatmalar',
        ctaEtiketi: 'İnceleyin',
        kartGoster: true,
        detaylar: [
            'Her hatırlatmada aynı düzen: ne zaman, nasıl, gelişmiş',
            'Bildirim ve sesli okuma iki ayrı anahtar',
            'Sesli okuma cümlesini her hatırlatmada kendiniz yazın',
            'Cuma, camiye gitme, yatış ve takvim uyarısında en fazla üç hatırlatma',
            'Akış önizlemesi saatleri gösterir',
        ],
    },
    // Cuma namazı hatırlatması (#173) + tekrar + ortak model (PR-A).
    {
        id: 'cuma-namazi-hatirlatmasi',
        oncekiIdler: ['cuma-periyodik-hatirlatma'],
        platformlar: ['android', 'ios'],
        surum: '0.37.0',
        tarih: '2026-10-17',
        baslik: 'Cuma namazı hatırlatması',
        aciklama:
            'Her cuma, öğle vaktinden istediğiniz kadar önce hatırlatalım — camiye rahatça yetişin.',
        detayAciklama:
            `Cuma hatırlatması vakit çıkarken değil, öğle vakti girmeden önce gelir: camiye gitmek için yola çıkacak zamana ihtiyacınız var. En fazla üç hatırlatma kurabilir, her birinin öğleden ne kadar önce geleceğini (15 dakika ile 3 saat arası) ve camiye çıkana kadar tekrarlanıp tekrarlanmayacağını seçersiniz. Hatırlatma açıkken ana ekranda cuma günü öğle namazı "Cuma" olarak görünür. Cuma öğlenin yerine geçtiği için ayrı bir kayıt tutulmaz; kıldığınızda öğle namazını işaretlersiniz. Özellik varsayılan olarak kapalıdır, Ayarlar › Hatırlatmalar'dan açabilirsiniz.`,
        ikon: 'mosque',
        hedefSayfa: 'CumaHatirlatmaAyarlari',
        ctaEtiketi: 'Hatırlatmayı açın',
        kartGoster: true,
        detaylar: [
            'Öğle vaktinden 15 dakika ile 3 saat önce, en fazla üç hatırlatma',
            'İsterseniz camiye çıkana kadar 5–60 dakikada bir tekrar',
            'Açıkken ana ekranda cuma günü öğle namazı "Cuma" olarak görünür',
            'Namaz kaydınız değişmez; işaretlemeyi öğle namazından yaparsınız',
            'Varsayılan olarak kapalıdır',
        ],
    },
    // "Camide kılacağım" — yürüme süresine göre erken hatırlatma (#292) + ortak model (PR-B).
    {
        id: 'camide-kilacagim',
        platformlar: ['android', 'ios'],
        surum: '0.37.0',
        tarih: '2026-10-17',
        baslik: 'Camiye zamanında yetişin',
        aciklama:
            'Camide kılmak istediğiniz vakitleri seçin; ezandan, camiye yürüme süreniz kadar önce hatırlatalım.',
        detayAciklama:
            `Ayarlar › Hatırlatmalar › "Camiye gitme vakti" bölümünden vakitleri tek tek seçebilir, yürüme süresini ve abdest için hazırlık payını belirleyebilirsiniz. En fazla üç hatırlatma kurabilirsiniz; yürüme ya da hazırlık sürenizi değiştirdiğinizde hepsi aynı farkla kayar. Cuma hatırlatmanız açıksa cuma günü öğle için ayrıca hatırlatılmazsınız.`,
        ikon: 'walking',
        hedefSayfa: 'CamiyeGitAyarlari',
        ctaEtiketi: 'Vakitlerinizi seçin',
        kartGoster: false,
        detaylar: [
            'Beş vakit için ayrı ayrı açılır',
            'İlk hatırlatma ezandan yürüme süresi + hazırlık payı kadar önce gelir',
            'Süreleri değiştirince bütün hatırlatmalar birlikte kayar',
            'Özel gün modunda hatırlatma gönderilmez',
        ],
    },
    // Yatış saatine göre yatsı hatırlatması + gün sonu muhasebesi (#290) + ortak model (PR-B).
    {
        id: 'yatis-hatirlatmasi',
        platformlar: ['android', 'ios'],
        surum: '0.37.0',
        tarih: '2026-10-17',
        baslik: 'Yatmadan önce hatırlatma',
        aciklama:
            'Her zamanki yatış saatinizi girin; yatsıyı işaretlemediyseniz uyumadan önce hatırlatalım, gün sonunda eksik vakitlerinizi tek bildirimde görün.',
        detayAciklama:
            'Yatsı vakti saatlerce sürer ve muhafızın "vakit çıkıyor" uyarısı sabaha kalır; asıl kayıp çoğu zaman uykuya dalmaktır. Yatış saatinizden belirlediğiniz süre önce hatırlatma gelir: yatsıyı işaretlemediyseniz yatsı hatırlatması, işaretlediyseniz günün muhasebesi ("Bugün 4/5 · öğle işaretlenmemiş"). En fazla üç hatırlatma kurabilirsiniz; tekrarlar aynı içeriği taşır. Tek eksik varsa bildirimden "Kıldım" diyebilir ya da kaza defterinize ekleyebilirsiniz. Özel gün aralığında gönderilmez.',
        ikon: 'bed',
        hedefSayfa: 'YatisHatirlatmaAyarlari',
        ctaEtiketi: 'Yatış saatinizi girin',
        kartGoster: true,
        detaylar: [
            'Gece yarısından sonra yatıyorsanız hatırlatma yine o günün namazlarını sayar',
            'Yatış saatiniz yatsı girmeden önceyse yatsı hatırlatması yatsı girdikten sonraya kayar',
            'Birden fazla eksik varsa bildirim uygulamayı açıp incelemenizi önerir',
        ],
    },
    // Nafile namaz vakitleri (#77) + çok adımlı hatırlatma (#273) + gerçek alarm ve gösterge (Faz 2).
    {
        id: 'nafile-namaz-vakitleri',
        oncekiIdler: ['nafile-kanal-ve-adimlar', 'ortak-hatirlatma-yetenekleri'],
        platformlar: ['android', 'ios'],
        surum: '0.34.0',
        tarih: '2026-10-17',
        baslik: 'Nafile namaz vakitleri',
        aciklama:
            'Kuşluk, evvâbîn ve teheccüd vakitlerini ana ekranda görebilir, namaz hatırlatmasındaki gibi birden çok hatırlatma kurabilirsiniz.',
        detayAciklama:
            `Ana ekrandaki günlük akışta kuşluk sabahın, evvâbîn akşamın, teheccüd yatsının ardında yer alır; vakti girince satır yeşile döner. Satıra dokununca vaktin ne zaman başlayıp bittiğini ve en faziletli zamanını okursunuz. Bir nafilenin ana ekranda görünüp görünmeyeceğini kendi kartındaki "Ana ekranda göster" satırından seçersiniz; hatırlatması kapalıyken de görünür. Her nafileye en fazla üç hatırlatma kurabilir, vakit girince mi yoksa vakit çıkmadan mı geleceğini seçersiniz; zaman şeridi bugünkü planı gösterir. Hatırlatma bildirim ya da sesli okuma olarak gelebilir. Teheccüd için gecenin son üçte birini ya da yatsıdan itibaren bir zamanı seçebilirsiniz. Bildirimdeki "Kıldım" o günün kalan hatırlatmalarını durdurur; puana ve seriye karışmaz. Vakitler Diyanet'in açıklamalarına göre hesaplanır.`,
        ikon: 'star-and-crescent',
        hedefSayfa: 'NafileAyarlari',
        ctaEtiketi: 'Nafile ayarlarını açın',
        kartGoster: true,
        detaylar: [
            'Kuşluk: güneş doğduktan yaklaşık 45 dk sonra başlar, öğleye 10 dk kalana kadar sürer',
            'Evvâbîn: akşam namazından sonra, yatsıya kadar',
            'Teheccüd: gecenin son üçte biri ya da yatsıdan itibaren seçtiğiniz zaman',
            'Nafile başına en fazla üç hatırlatma; bildirim ya da sesli okuma',
            '"Ana ekranda göster" her nafilenin kendi kartında',
            'Hepsi varsayılan olarak kapalıdır; istediğinizi açarsınız',
        ],
    },
    // Gerçek alarm (#74): Android'de telefonun alarmı, iPhone'da sistem alarmı (yalnız alarmı
    // destekleyen iOS'ta görünür → `gercekAlarm` yeteneği). Alarm kapsamı (ilk / her uyarı) Faz 2.
    {
        id: 'gercek-alarm',
        oncekiIdler: ['gercek-alarm-iphone'],
        platformlar: ['android', 'ios'],
        surum: '0.34.0',
        tarih: '2026-10-17',
        baslik: 'Hatırlatmalarda gerçek alarm',
        aciklama:
            'İstediğiniz hatırlatma adımında "Gerçek alarm"ı açın: o adımda telefonunuzun alarmı çalar, sessiz moddayken de duyulur.',
        detayAciklama:
            'Bir hatırlatma adımına dokunup "Gerçek alarm" anahtarını açabilirsiniz; örneğin sabah için vakit girer girmez, öğle için vaktin çıkmasına 20 dakika kala. Alarmın yalnız adımın ilk uyarısında mı yoksa her tekrarında mı çalacağını seçersiniz; diğer tekrarlar normal bildirimle gelir. Alarm ekranında "Kıldım" düğmesini görürsünüz. "Akışı önizle" alarmın çalacağı saatleri ayrıca gösterir.',
        ikon: 'clock',
        hedefSayfa: 'MuhafizAyarlari',
        ctaEtiketi: 'Alarmı kurun',
        kartGoster: true,
        yetenek: 'gercekAlarm',
        detaylar: [
            'Vakit çıkmadan, nafile, cuma, camiye gitme, yatmadan önce ve toplantı hatırlatmalarında kullanılabilir',
            'Alarm yalnız ilk uyarıda ya da her uyarıda çalabilir',
            'Alarmı durdurmak namazı kılındı saymaz; "Kıldım" düğmesi ya da uygulama işaretler',
            'Alarmın çalamadığı durumlarda aynı hatırlatma bildirim olarak gelir',
        ],
    },
    // Kaza Defteri 2.0 — hareket defteri, otomatik ekleme, yeniden hesaplama önizlemesi.
    {
        id: 'kaza-defteri-2',
        platformlar: ['android', 'ios'],
        surum: '0.33.0',
        tarih: '2026-10-16',
        baslik: 'Kaza Defteri her hareketi hatırlıyor',
        aciklama:
            'Eklediğiniz, kıldığınız ve bildirimden gelen her kaza ayrı bir satır olarak saklanır; yeniden hesapladığınızda emeğiniz kaybolmaz. İsterseniz kılınmayan farzlar namaz günü bitince kendiliğinden eklenir.',
        detayAciklama:
            'Kaza Defteri\'nin "Hareket geçmişi" ekranında her kaydın ne zaman, hangi kaynaktan ve hangi cihazdan geldiğini görebilirsiniz. Sihirbazla yeniden hesapladığınızda yalnız hesaplanan borç değişir; elle eklediğiniz, bildirimden eklenen ve kıldığınız kazalar yeni hesaba kendiliğinden uygulanır ve uygulamadan önce önizlenir. Otomatik ekleme varsayılan olarak kapalıdır: açarsanız işaretlemediğiniz farzlar ertesi imsakta deftere eklenir, sonradan "kıldım" derseniz geri alınır. Hiç işaret olmayan günler önce size sorulur.',
        ikon: 'book',
        kartGoster: true,
        detaylar: [
            'Hiçbir kayıt silinmez: temizlik kayıtları gizler ve her temizlik geri alınabilir',
            'Vitir namazının otomatik eklenmesi ortak mezhep ayarınıza bağlıdır (Hanefî: vacip)',
            'Hesaplanan borçtan fazla kıldığınız kazalar ayrıca gösterilir',
            'İki cihazınızdaki defterler birbirini ezmeden birleşir',
        ],
    },
    // Apple Watch uygulaması (#285) — yalnız saat hedefini taşıyan iOS build'inde
    // görünür (saat bayrağı kapalıyken duyuru da yok).
    {
        id: 'apple-watch-uygulamasi',
        platformlar: ['ios'],
        surum: '0.100.0',
        tarih: '2026-12-31',
        baslik: 'Namaz Akışı Apple Watch\'ta',
        aciklama:
            'Saatiniz vaktin gökyüzünü ve çıkışına kalan süreyi gösterir; bir dokunuşla "Kıldım" der, yanlışsa hemen geri alırsınız.',
        detayAciklama:
            'Saat uygulaması vakitleri iPhone\'unuzdan alır. Gökyüzü vakte göre değişir, kenardaki halka günün beş vaktini gösterir: kıldıklarınız parlak, kalanlar soluktur. Digital Crown\'u çevirerek günün öteki vakitlerine bakabilirsiniz. Kıblede seccade Kâbe\'ye döner, kaç derece döneceğinizi yazar; tam yönde ekran yeşile döner. Akıllı destedeki karttan uygulamayı açmadan "Kıldım" diyebilir, kadranınıza kalan süreyi, kıbleyi ve tesbihatı ekleyebilirsiniz.',
        ikon: 'clock',
        kartGoster: true,
        yetenek: 'appleWatch',
        detaylar: [
            'Tek dokunuşla "Kıldım", hemen ardından "Geri al"',
            'Kıblede dönülecek yön ve derece, tam yönde yeşil ekran',
            'Akıllı deste kartı ve kadran için kalan süre, kıble ve tesbihat',
            'Telefonunuz yanınızda değilken de hatırlatmalar bileğinize gelir; dediğiniz "Kıldım", bağlantı kurulunca işlenir',
            'İmsak ve teheccüd için saat yalnız titreşimle uyandırır',
            'Tesbihat sayacı yalnız saatte tutulur ve 90 dakika sonra sıfırlanır',
            'Saat uygulamasını iPhone\'unuzdaki Watch uygulamasından yükleyebilirsiniz',
        ],
    },
    // iOS widget'ları + canlı etkinlik (#295, #282 iOS ikizi) — yalnız uzantıyı
    // taşıyan iOS build'inde görünür (widget bayrağı kapalıyken duyuru da yok).
    {
        id: 'ios-widget-canli-etkinlik',
        platformlar: ['ios'],
        surum: '0.76.0',
        tarih: '2026-12-08',
        baslik: 'iPhone\'da kilit ekranı ve Dinamik Ada',
        aciklama:
            'Vakti ve çıkışına kalan süreyi kilit ekranına, StandBy\'a ve ana ekrana widget olarak ekleyebilirsiniz; vakit çıkarken, iftar ve sahura doğru, seriniz bozulmadan önce geri sayım Dinamik Ada\'da görünür.',
        detayAciklama:
            'Kilit ekranını düzenleyip "Namaz Akışı"nı seçerek içinde bulunulan vakti, kalan süreyi ve çıkış saatini görebilirsiniz. Ana ekrandaki widget günün beş vaktini gösterir ve "Kıldım" düğmesiyle vakti uygulamayı açmadan işaretlemenizi sağlar. Canlı etkinlik için hangi geri sayımın ne zaman başlayacağını Ayarlar\'dan seçebilirsiniz.',
        ikon: 'mobile-alt',
        hedefSayfa: 'NowBarAyarlari',
        ctaEtiketi: 'İnceleyin',
        kartGoster: true,
        yetenek: 'iosWidget',
        detaylar: [
            'Kilit ekranı ve StandBy yalnız gösterir; işaretleme ana ekranda ve canlı etkinlikte yapılır',
            'Vakit geri sayımı uygulama açıkken başlar, sonra uygulamayı kapatsanız da sürer',
            'Geri sayımı telefonunuz çizer; widget pil tüketmek için sürekli yenilenmez',
        ],
    },
    // Seferîlik bilgi kartı (#296) — kart kapalı; özellik ana ekranda kendiliğinden çıkar.
    {
        id: 'seferilik-bilgi-karti',
        platformlar: ['android', 'ios'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Yolculukta bilgi kartı',
        aciklama:
            'İkamet yerinizden yaklaşık 90 km uzaklaştığınızda ana ekranda, Diyanet\'in yolculuk (seferîlik) fetvalarını mezhebinize göre özetleyen kısa bir bilgi kartı görürsünüz.',
        detayAciklama:
            'Kart bir hüküm vermez; ölçüyü (yaklaşık 90 km), kalış süresini, dört rekâtlı farzların kısaltılmasını (kasr) ve namazları birleştirmeyi (cem) Diyanet Din İşleri Yüksek Kurulu fetvalarına dayanarak özetler ve kaynağa yönlendirir. Yolculuk başına bir kez çıkar, bildirim göndermez. Ayarlar\'dan mezhebinizi (Hanefî veya Şâfiî) ve ikamet yerinizi seçebilir, kartı kapatabilirsiniz.',
        ikon: 'route',
        hedefSayfa: 'SeferilikAyarlari',
        ctaEtiketi: 'İnceleyin',
        kartGoster: false,
        detaylar: [
            'Mezhep seçimi yalnız kartın içeriğini değiştirir; namaz vakitleri aynı kalır',
            'Mesafe kuş uçuşu ölçülür; yolcu sayılıp sayılmadığınız yolculuğunuzun amacına, süresine ve niyetinize bağlıdır',
            '"Burası evim" ile ikamet yerinizi tek dokunuşla güncelleyebilirsiniz',
        ],
    },
    // Sade görünüm (#295) — yaşlı kullanıcılar için tek ekran.
    {
        id: 'sade-gorunum',
        platformlar: ['android', 'ios'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Sade görünüm',
        aciklama:
            'Ana ekranda yalnız şu anki vakit, kalan süre ve büyük bir "Kıldım" düğmesi: büyüklerimiz için tek bakışta anlaşılan, dokununca sesli okunan bir ekran.',
        detayAciklama:
            'Ayarlar > Görünüm\'den açtığınızda ana ekran sadeleşir: vaktin adı ve kalan süre büyük yazıyla görünür, altında sıradaki vakit yer alır. Vakte dokunduğunuzda "Şimdi ikindi vakti. Çıkmasına 42 dakika var." gibi sesli okunur. Diğer bölümlere ekranın altındaki "Tüm uygulamayı açın" bağlantısıyla geçebilirsiniz; uygulamayı kapatıp açtığınızda sade görünüme dönülür.',
        ikon: 'eye',
        hedefSayfa: 'GorünumAyarlari',
        ctaEtiketi: 'Görünümü açın',
        kartGoster: true,
        detaylar: [
            'Telefonunuzun yazı boyutu ayarına uyar',
            'Kalan süre dakikada bir güncellenir',
            'Kerahat vaktinde işaretlemeden önce yine size sorulur',
        ],
    },
    // Samsung Rutinler + Tasker/MacroDroid/Automate eklentisi (#278) + "Kıldım" güven
    // listesi ve anında susturma (#299) — yalnız Android; kart kapalı.
    {
        id: 'otomasyonlarla-kullanin',
        oncekiIdler: ['kildim-guven-listesi'],
        platformlar: ['android'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Otomasyonlarla kullanın',
        aciklama:
            'Vakit girince telefonunuz sessize alınsın, camiye girince bir şey kapansın: Samsung Rutinler, Tasker ve MacroDroid ile Namaz Akışı\'nı birlikte kullanabilirsiniz.',
        detayAciklama:
            'Samsung Rutinler\'in "Bildirim alındığında" koşuluna "Öğle vakti girdi" ya da "Camidesiniz" gibi sabit bir anahtar kelime yazarak rutininizi başlatabilir, "Şu anki vakti kıldım" kısayolunu rutinin eylemi yapabilirsiniz. Tasker, MacroDroid ve Automate\'te Namaz Akışı eklentisi vakit girdi, vakit çıkıyor ve camidesiniz olaylarını verir; "Kıldım" eylemiyle namazınızı işaretler. Bir uygulama namazınızı ilk kez işaretlemek istediğinde size bir kez sorulur: her zaman izin verebilir, yalnız o seferlik onaylayabilir ya da engelleyebilirsiniz. Bildirimdeki "Kıldım" uygulamayı açmadan o vaktin kalan uyarılarını ve sesli okumalarını hemen susturur.',
        ikon: 'magic',
        hedefSayfa: 'OtomasyonRehberi',
        ctaEtiketi: 'Rehberi açın',
        kartGoster: false,
        detaylar: [
            'Vakit bildirimleri sabit bir başlıkla gelir: "Öğle vakti girdi"',
            'Tasker değişkenleri: %vakit, %vakitkodu, %tarih, %kalandk, %cami',
            'İzin verdiğiniz otomasyon bir daha onay sormadan çalışır; engellediğinizin istekleri yok sayılır',
            'Kararlarınızı "Kıldım işaretleyebilen uygulamalar" bölümünden değiştirebilirsiniz',
            'Ana ekran kısayolları, widget ve hızlı ayarlar kutusu her zaman çalışır',
        ],
    },
    // "Her farzla bir kaza" önerisi (#294).
    {
        id: 'her-farzla-bir-kaza',
        platformlar: ['android', 'ios'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Her farzla bir kaza',
        aciklama:
            'Kaza borcunuz varsa, ana ekranda bir farzı kıldım olarak işaretlediğinizde bir kaza kılmanızı öneririz; tek dokunuşla defterinizden düşebilirsiniz.',
        detayAciklama:
            'Yeni bir hatırlatma yerine zaten kıldığınız farza bağlanan küçük bir öneridir: öğleyi işaretlediğinizde bir öğle kazası, o vaktin borcu yoksa en çok borcunuz olan kaza önerilir. "Şimdi değil" derseniz o gün bir daha sorulmaz. Kaza Defteri\'ndeki "Her farzla bir kaza" anahtarıyla kapatabilirsiniz.',
        ikon: 'book',
        kartGoster: false,
        detaylar: [
            'Yalnız o anki vaktin farzını işaretlediğinizde sorulur',
            'Kerahat vaktinde sorulmaz',
            'Kaza defteriniz boşsa hiç sorulmaz',
            'Aynı vakit için günde en fazla bir kez sorulur',
        ],
    },
    // Siri, Kısayollar ve Odak filtresi (#279) — yalnız iPhone; kart kapalı.
    {
        id: 'ios-siri-kisayollar-odak',
        platformlar: ['ios'],
        surum: '0.57.0',
        tarih: '2026-10-20',
        baslik: "iPhone'da Siri, Kısayollar ve Odak",
        aciklama:
            "Siri'ye sıradaki namazı sorabilir, kıldığınız vakti sesinizle işaretleyebilir ve \"Namaz\" Odağınızda hatırlatmaları sessize alabilirsiniz.",
        detayAciklama:
            "Kurulum gerekmez: \"Namaz Akışı sıradaki namaz ne zaman\", \"Namaz Akışı şu anki vakti kıldım\" ya da \"Namaz Akışı kıbleyi aç\" demeniz yeterli. Aynı eylemler Kısayollar uygulamasında, Spotlight aramasında ve Eylem düğmesinde de görünür. Kıldım işaretlemesi siz onayladıktan sonra yapılır ve uygulamayı açtığınızda takviminize işlenir. Ayarlar > Odak bölümünden kendi Odağınıza Namaz Akışı filtresini ekleyip \"Hatırlatmaları sessiz ver\"i açarsanız, o Odak açıkken namaz hatırlatmaları ekranı yakmadan ve ses çıkarmadan gelir.",
        ikon: 'microphone',
        kartGoster: false,
        detaylar: [
            'Siri sıradaki namazı ve giriş saatini söyler',
            '"Şu anki vakti kıldım" onayınızla işaretler',
            'Odak filtresi açıkken hatırlatmalar en fazla 3 saat sessiz gelir',
            'Kısayollar için yeni eylemler: sıradaki vaktin adı, sıradaki vakte kalan dakika, şu anki vakit kılındı mı',
            'Bu eylemlerle "Eğer" bloğu kurup kendi otomasyonunuzu yazabilirsiniz',
        ],
    },
    // Android canlı sayaç: durum çubuğu + Samsung Now Bar (#282) ve öğe seçimi (ikinci aşama).
    // Yalnız Android; kart kapalı.
    {
        id: 'sayac-canli-guncelleme',
        oncekiIdler: ['now-bar-secimi'],
        platformlar: ['android'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Geri sayım durum çubuğunda ve Now Bar\'da',
        aciklama:
            'Vaktin son dakikaları, iftar ve sahur sayacı durum çubuğunda kalan süreyle görünür; Samsung cihazlarda Now Bar\'a da taşınır. Neyin ne zaman görüneceğini siz seçersiniz.',
        detayAciklama:
            `Kalan süreyi bildirim panelini açmadan görebilirsiniz; bildirimde vaktin ne kadarının geçtiği bir çubukla gösterilir, vakit sayacındaki "Kıldım" düğmesiyle tek dokunuşta işaretlersiniz. Ayarlar'daki "Canlı sayaçlar" sayfasında her vakti, iftarı, sahuru, cumayı, nafileleri ve seriyi tek tek açabilir, geri sayımın "vakit girince" mi yoksa "son dakikalarda" mı başlayacağını seçebilirsiniz. Aynı anda yalnız bir sayaç öne çıkar; Wear OS saatiniz de aynı seçimi kullanır. Bu gösterimi telefonunuzun bildirim ayarlarındaki "Canlı güncellemeler" seçeneğiyle kapatabilirsiniz.`,
        ikon: 'stopwatch',
        hedefSayfa: 'NowBarAyarlari',
        ctaEtiketi: 'Seçimlerinizi yapın',
        kartGoster: false,
        detaylar: [
            'Durum çubuğunda kalan süre: "12 dk", "1 sa 5 dk"',
            'Vakit sayacında tek dokunuşla "Kıldım"',
            'Beş vakit ayrı ayrı; cuma, nafileler ve seri için de sayaç',
            'Sayaç tam zamanında başlar; uygulamanın açık olması gerekmez',
        ],
    },
    // Namaz Muhafızı: vakte özel adımlar + sesli okuma (0.24), adım aç/kapa (0.24), giriş
    // yönü ve vakit uzunluğuna kadar eşik (0.25), 1–6 hatırlatma + ton (#274, 0.31).
    {
        id: 'muhafiz-vakit-seviye-sesli-anons',
        oncekiIdler: [
            'muhafiz-adim-ac-kapa',
            'muhafiz-giris-yonu',
            'muhafiz-dinamik-esik',
            'muhafiz-hatirlatma-sayisi',
        ],
        platformlar: ['android', 'ios'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Her vakte kendi hatırlatma akışı',
        aciklama:
            '"Vakit çıkmadan" sayfasında her vakit için 1 ile 6 arasında hatırlatma kurar; ne zaman başlayacağını, sertliğini ve sesli okunup okunmayacağını vakit vakit seçersiniz.',
        detayAciklama:
            `Her vakit için "1. hatırlatma, 2. hatırlatma…" diye kendi akışınızı kurarsınız; numaralar zamana göre kendiliğinden sıralanır. Hatırlatmaların vaktin çıkışına doğru mu yoksa vakit girer girmez başlayıp çıkana kadar mı süreceğini seçersiniz; zaman şeridi bugünkü planı gösterir. Bir hatırlatmayı vaktin o günkü uzunluğu kadar erkene alabilirsiniz; çok uzun aralıklarda bildirim yağmuru olmasın diye tekrar sıklığı gerektiğinde seyreltilir ve bu adımın altında söylenir. Her hatırlatmada sertliği ayrı seçersiniz: Nazik, Uyarı, Sert ya da Acil. Acil yalnız vaktin son 15 dakikasında Rahatsız Etmeyin'i deler. İstemediğiniz adımı tek dokunuşla kapatırsınız; kapattığınız adım ayarlarını unutmaz. Hazır yoğunluklar (Hafif, Normal, Yoğun) gereksiz tekrarlar yerine son dakikalarda sesli okumayı kullanır; sesli okuma siz onaylamadan açılmaz. "Akışı önizle" ile o vakitte alacağınız tüm hatırlatmaları önceden görür ve dinlersiniz.`,
        ikon: 'shield-alt',
        hedefSayfa: 'MuhafizAyarlari',
        ctaEtiketi: 'Hatırlatmalarınızı düzenleyin',
        kartGoster: true,
        detaylar: [
            'Vakit başına en fazla 6 hatırlatma; istemediğinizi silin ya da kapatın',
            'Vaktin çıkışına doğru ya da vakit girer girmez başlayan hatırlatma',
            'Sertlik (Nazik, Uyarı, Sert, Acil) her hatırlatmada ayrı seçilir',
            'Vaktin bitmesine çok varken sert hatırlatma bile "vakit çıkıyor" demez',
            'Bir vaktin ayarını tek dokunuşla diğer vakitlere kopyalayın',
            '"Akışı önizle" ile tüm hatırlatmaları önceden görün ve dinleyin',
        ],
    },
    // Namazda sessiz: Camideyim (#297) + harita ve güven puanı (Faz 2) + Namaz modu —
    // yalnız Android (iPhone'un yolu ayrı duyuru: 'ios-namazda-sessiz-odak'); kart kapalı.
    {
        id: 'camideyim',
        oncekiIdler: ['camideyim-harita', 'namaz-modu'],
        platformlar: ['android'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Namazda telefonunuz kendiliğinden sessize geçer',
        aciklama:
            'Camiye girdiğinizde, cuma hutbesinde ya da isterseniz her vakit girince telefonunuzda "Namaz" modu açılır; emin olunamayan durumlarda önce size sorulur.',
        detayAciklama:
            `Telefonunuz yakınınızdaki camileri izler; ezan vaktine yakınlığı, caminin içinde olup olmadığınızı ve hızınızı birlikte değerlendirir. Önünden geçerken ya da vakit dışında uğradığınızda hiçbir şey olmaz. Aramaların ve bildirimlerin namazda ne yapacağını telefonunuzun kendi ayarlarında siz seçersiniz. "Kıldım" dediğinizde mod kapanır; elle kapatırsanız o vakit için yeniden açılmaz. Haritada camileri görür, algılama alanını daraltabilir, iş yerinizdeki mescidi kendiniz ekleyebilirsiniz. Konumunuz telefonunuzdan çıkmaz.`,
        ikon: 'mosque',
        hedefSayfa: 'CamideyimAyarlari',
        ctaEtiketi: 'Namazda sessiz ayarını açın',
        kartGoster: false,
        detaylar: [
            'Camide, cuma hutbesinde ve isterseniz her vakit girince açılır',
            'Akıllı, otomatik ya da sorarak açılış; yakındaki tüm camiler ya da yalnız seçtikleriniz',
            'Haritada alanı 10–150 m arasında ayarlama, iğne koyarak yer ekleme',
            'Hatırlatmalar iptal edilmez, sessiz gelir; sesli okuma konuşmaz',
            'Harita: © OpenStreetMap katkıcıları, OpenFreeMap',
        ],
    },
    // Bilinçli olarak NÖTR ve kartsız (#272): özel gün etiketi açıklanmaz,
    // yalnız "Neler Yeni" listesinde görünür.
    {
        id: 'ozel-gun-hatirlatma-sessizligi',
        platformlar: ['android', 'ios'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Özel günlerde hatırlatmalar durur',
        aciklama:
            'Özel gün modu açıkken seçtiğiniz tarihler boyunca namaz hatırlatmaları da durur; tarihler bitince kendiliğinden geri gelir.',
        detayAciklama:
            'Özel gün modu serinizi dondurmakla kalmaz: seçtiğiniz tarihler boyunca vakit bildirimleri, namaz muhafızı ve sesli okumaları, vakit sayacı ve nafile hatırlatmaları da gönderilmez. Tarihler bittiğinde hatırlatmalar sizin bir şey yapmanıza gerek kalmadan geri gelir.',
        ikon: 'bell-slash',
        hedefSayfa: 'OzelGunAyarlari',
        ctaEtiketi: 'Özel gün ayarını açın',
        kartGoster: false,
        detaylar: [
            'Serinizin dondurulması aynen sürer',
            'Bu tarihlerde vakit, muhafız, sayaç ve nafile hatırlatmaları gelmez',
            'Tarihler bitince hatırlatmalar kendiliğinden geri gelir',
        ],
    },
    // Kontrol Merkezi "Kıldım" kontrolü (Android hızlı ayar kutusu ikizi). Yalnız kontrolü
    // taşıyan build'de ve kontrolleri destekleyen iPhone'larda görünür.
    {
        id: 'ios-kontrol-merkezi-kildim',
        platformlar: ['ios'],
        surum: '0.57.0',
        tarih: '2026-10-20',
        baslik: "Kontrol Merkezi'nden Kıldım",
        aciklama:
            "Kontrol Merkezi'ne, kilit ekranına ya da Eylem düğmesine \"Vakti kıldım\" kontrolünü ekleyerek içinde bulunduğunuz vakti tek dokunuşla işaretleyebilirsiniz.",
        detayAciklama:
            "Kontrol Merkezi'ni açıp düzenleyin, \"Namaz Akışı\" altından \"Vakti kıldım\"ı seçin. Kontrolde o anki vaktin adı yazar; dokununca vakit kılındı olarak işaretlenir. Kilit ekranından dokunduğunuzda önce telefonunuzun kilidini açmanız istenir. Kılınacak vakit yoksa kontrol bunu söyler ve hiçbir şey işaretlemez.",
        ikon: 'check-circle',
        kartGoster: false,
        yetenek: 'kontrolMerkezi',
        detaylar: [
            'Kontrol Merkezi, kilit ekranı ve Eylem düğmesi',
            'O anki vaktin adı kontrolün üstünde yazar',
            'Kilit ekranında işaretlemeden önce kilit açılır',
        ],
    },
    // iPad desteği (Apple eşitliği): Android tablet düzeninin (#283) iPad ikizi. Postür ve
    // kapak ekranı cümleleri yok; iPad'de uygulama dikey, yatay ve Split View'da çalışır.
    {
        id: 'ipad-duzeni',
        platformlar: ['ios'],
        surum: '0.57.0',
        tarih: '2026-10-20',
        baslik: "iPad'de geniş düzen",
        aciklama:
            "Namaz Akışı iPad'de ekranın tamamını kullanır: solda vakit kartı ve geri sayım, sağda günlük akış.",
        detayAciklama:
            "iPad'de ana ekran iki sütunda açılır; şu anki vakti ve günün tüm vakitlerini aynı anda görürsünüz. Ayar ekranları ortada okunaklı bir genişlikte durur. Kayıtlarınız ve ayarlarınız iPhone'dakiyle aynı şekilde çalışır.",
        ikon: 'tablet-alt',
        detaylar: [
            'Solda vakit kartı ve geri sayım, sağda günlük akış',
            'Ayar ekranları ortada okunaklı genişlikte',
            'Yatay tuttuğunuzda vakit kartı, günlük akış ve "Bu hafta" yan yana durur',
        ],
        yetenek: 'ipad',
    },
    // Katlanabilir ve tablet düzeni (#283) + masaüstü postürü ve Flex Window widget'ı
    // (ikinci aşama). Yalnız Android: postür ve kapak ekranı cümleleri iPad'de geçersiz olurdu.
    {
        id: 'katlanabilir-tablet-duzeni',
        oncekiIdler: ['katlanabilir-masaustu-posturu'],
        platformlar: ['android'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Katlanabilir ve tablet ekranlara uygun düzen',
        aciklama:
            'Tabletlerde ve katlanabilir telefonların iç ekranında ana ekran iki sütunda açılır; yarı açık katlanabilir telefonda üst yarıda büyük bir geri sayım görürsünüz.',
        detayAciklama:
            'Geniş ekranlarda solda şu anki vakit kartını ve geri sayımı, sağda günlük akışı aynı anda görürsünüz; ayar ekranları ortada okunaklı bir genişlikte durur. Tablette ve katlanabilir telefonun iç ekranında uygulamayı yatay da kullanabilirsiniz; katlayıp açtığınızda geri sayım ve baktığınız gün olduğu gibi kalır. Galaxy Z Fold ya da Z Flip\'i dizüstü bilgisayar gibi yarı açık bıraktığınızda dik duran üst yarıda kalan süreyi uzaktan okunacak büyüklükte görür, işaretlemeyi masadaki alt yarıdan yaparsınız. Galaxy Z Flip kapak ekranına da bir widget ekleyebilirsiniz. Telefon ekranında düzen aynı kalır.',
        ikon: 'tablet-alt',
        detaylar: [
            'Geniş ekranda solda vakit kartı, sağda günlük akış',
            'Tablette ve katlanabilir iç ekranda yatay kullanım',
            'Yarı açık katlanabilirde üstte büyük geri sayım, altta günlük akış',
            'Tablet yatayken Görünüm > Ev ekranı ile büyük bir vakit panosu açabilirsiniz',
            'Galaxy Z Flip kapak ekranı için widget',
            'Telefon ekranında düzen aynı kalır',
        ],
    },
    // Ana ekran widget'ları (0.21) + Widget 2.0, hızlı ayarlar kutusu, kısayollar (#275/#276).
    {
        id: 'ana-ekran-widgetlari',
        oncekiIdler: ['widget-2-hizli-ayarlar'],
        platformlar: ['android'],
        surum: '0.31.0',
        tarih: '2026-10-13',
        baslik: 'Widget ve tek dokunuşla "Kıldım"',
        aciklama:
            'Ana ekran widget\'ından, hızlı ayarlar kutusundan ya da uygulama kısayolundan, uygulamayı açmadan vakti görüp "Kıldım" diyebilirsiniz.',
        detayAciklama:
            'Widget küçük başlar, büyüttükçe daha çok şey gösterir: 1×1 boyutta içinde bulunduğunuz vakti ve çıkış saatini, 2×2 boyutta kalan süreyi ve "Kıldım" düğmesini, 4×2 boyutta günün beş vaktini görürsünüz. Kalan süre hiçbir zaman eskimez; çıkış saati her boyutta yazılıdır. Widget\'a uzun basıp "Düzenle" ile zemini, opaklığı ve büyük yazılacak bilgiyi seçebilirsiniz. Eski yeşil görünümü sevenler için "Namaz Akışı — Klasik" widget\'ları da listede: küçük olan sıradaki vakte kalan süreyi, geniş olan geri sayımla birlikte günün vakitlerini gösterir. Bildirim panelinin hızlı ayarlarına "Kıldım" kutusunu ekleyebilir, uygulama simgesine uzun basarak Kıble, Kaza defteri ve "Şu anki vakti kıldım" kısayollarını kullanabilirsiniz. Eklemek için ana ekranınıza uzun basın, "Widget\'lar" bölümünden Namaz Akışı\'nı seçin.',
        ikon: 'th-large',
        kartGoster: true,
        detaylar: [
            'Widget\'tan, kutudan ya da kısayoldan yaptığınız işaretleme uygulamaya, bildirimlere ve saatinize anında yansır',
            'Güneş doğduktan öğleye kadar işaretleme kapalıdır; sıradaki vakit gösterilir',
            'Bu yollar yalnızca işaretler; geri almak için uygulamayı kullanabilirsiniz',
            'Widget dakikada bir uyanmaz, pilinizi korur',
            'Yeşil klasik widget\'lar da seçilebilir',
        ],
    },
    {
        id: 'konum-degisim-bildirimi',
        // iPhone'a #249 ile açıldı; surum Android'de yeniden "yeni" görünmesin diye aynı.
        platformlar: ['android', 'ios'],
        surum: '0.30.0',
        tarih: '2026-09-29',
        baslik: 'Konumunuz değişince haber veriyoruz',
        aciklama:
            'Başka bir ilçeye ya da şehre geçtiğinizde uygulama vakitleri kendiliğinden günceller ve bunu sessiz bir bildirimle size söyler.',
        detayAciklama:
            'Seyahatte otomatik güncelleme açıksa uygulama yer değiştirdiğinizi arka planda fark eder ve namaz vakitlerini yeni konumunuza göre ayarlar. İlçeniz ya da şehriniz değiştiğinde "Konumunuz güncellendi" bildirimini görürsünüz. Bildirim ses ve titreşim çıkarmaz, yalnızca bildirim listesinde durur. Aynı ilçe içinde dolaşırken bildirim gelmez. İsterseniz Konum Ayarları\'ndan kapatabilirsiniz.',
        ikon: 'map-marker-alt',
        hedefSayfa: 'KonumAyarlari',
        ctaEtiketi: 'Konum ayarlarını açın',
        kartGoster: true,
        detaylar: [
            'Yalnızca ilçe ya da şehir değişince bildirim gelir',
            'Ses ve titreşim çıkarmaz',
            'Konumu elle yenilediğinizde ekranda kısa bir mesaj görürsünüz',
            'Konum Ayarları\'ndan kapatabilirsiniz',
        ],
    },
    {
        id: 'gunluk-akis-zinciri',
        platformlar: ['android', 'ios'],
        surum: '0.29.0',
        tarih: '2026-09-29',
        baslik: 'Vakit saatleri ana ekranda',
        aciklama:
            'Günlük Akış her vaktin giriş saatini gösterir ve kıldığınız namazları yeşil bir zincirle birbirine bağlar.',
        detayAciklama:
            'Ana ekrandaki Günlük Akış listesinde her vaktin solunda o vaktin giriş saati yazar; günün planını tek bakışta görebilirsiniz. Vakitler bir zincirle birbirine bağlıdır: kıldığınız namazlardan şu anki vakte kadar olan bağlantılar yeşile döner, arada kılınmamış bir vakit varsa zincir orada kopar. Şu anki vakit ayrıca çerçeveyle öne çıkar.',
        ikon: 'link',
        kartGoster: false,
        detaylar: [
            'Her vaktin giriş saati listede',
            'Kılınan vakitler yeşil zincirle bağlanır',
            'Şu anki vakit çerçeveyle öne çıkar',
            'Ekran okuyucu saati de okur',
        ],
    },
    {
        id: 'seri-gun-sonu-sayaci',
        platformlar: ['android'],
        surum: '0.25.0',
        tarih: '2026-08-28',
        baslik: 'Serinizi kurtaracak geri sayım',
        aciklama:
            'Gün bitmeden namazlarınız eksikse, kalan süreyi bildirim gölgeliğinde büyük bir geri sayımla görürsünüz.',
        detayAciklama:
            'Seri gününüz ertesi imsakta biter. O ana iki saat kala bugünkü namazlarınız hâlâ eksikse, iftar ve sahur sayaçlarındaki gibi büyük bir geri sayım bildirimi çıkar ve serinizi kurtarmak için ne kadar vaktiniz kaldığını gösterir. Gününüzü zaten tamamladıysanız bu bildirim hiç görünmez. Gün sonu hatırlatmasını kapattıysanız geri sayım da çıkmaz.',
        ikon: 'hourglass-half',
        hedefSayfa: 'SeriHedefAyarlari',
        ctaEtiketi: 'Seri ayarlarınıza bakın',
        kartGoster: false,
        detaylar: [
            'Seri gününün bitimine iki saat kala görünür',
            'Gününüz tamsa hiç çıkmaz',
            'Kalan süre bildirimde canlı olarak akar',
            'Gün sonu hatırlatması kapalıysa çıkmaz',
        ],
    },
    {
        id: 'konumu-tek-dokunusla-yenile',
        platformlar: ['android', 'ios'],
        surum: '0.25.0',
        tarih: '2026-08-27',
        baslik: 'Konumunuzu tek dokunuşla yenileyin',
        aciklama:
            'Otomatik konum kullanıyorsanız ana ekrandaki konum rozetine dokunarak vakitleri anında güncel konumunuza göre hesaplatabilirsiniz.',
        detayAciklama:
            'Otomatik konum modunda uygulama şehir değiştirdiğinizi kendiliğinden fark eder; ancak bazı cihazlarda bu algılama gecikebilir. Beklemek yerine ana ekranda vaktin üstündeki konum rozetine dokunmanız yeterli: güncel konumunuz alınır; namaz vakitleri, hatırlatmalar, iftar/sahur sayaçları ve widget aynı anda yeni konumunuza göre tazelenir. Aynı düğme Ayarlar\'daki "Konum" satırında da bulunur. Manuel konum seçtiyseniz düğme görünmez — o zaman konum sizin seçiminizdir.',
        ikon: 'sync-alt',
        hedefSayfa: 'KonumAyarlari',
        ctaEtiketi: 'Konumunuzu kontrol edin',
        kartGoster: true,
        detaylar: [
            'Ana ekrandaki konum rozetine dokunun, konum anında yenilensin',
            'Aynı düğme Ayarlar > Konum satırında da var',
            'Vakitler, hatırlatmalar, sayaçlar ve widget birlikte güncellenir',
            'Yalnızca otomatik konum modunda görünür',
        ],
    },
    {
        id: 'toparlanma-iki-gun',
        platformlar: ['android', 'ios'],
        surum: '0.25.0',
        tarih: '2026-08-27',
        baslik: 'Serinizi 2 günde kurtarın',
        aciklama:
            'Uzun bir seriyi bir gün kaçırdığınızda serinizi geri almak için 2 gün tam kılmanız yeterli.',
        detayAciklama:
            'Uzun bir seriyi bir gün kaçırdığınızda toparlanma modu devreye girer ve tam kıldığınız 2 günle eski serinizi geri kazanırsınız. Toparlanmada kıldığınız günler de serinize eklenir: 22 günlük seriniz varsa toparlanma bittiğinde 24 günle devam edersiniz. Aynı gün içinde bir namazın işaretini geri alıp yeniden koymak toparlanma ilerlemenizi bozmaz.',
        ikon: 'heartbeat',
        kartGoster: false,
        detaylar: [
            'Toparlanma için 2 tam gün yeterli',
            'Toparlanmada kıldığınız günler serinize eklenir',
            'İşareti geri alıp tekrar koyunca ilerleme sıfırlanmaz',
        ],
    },
    {
        id: 'yerel-yedekleme',
        platformlar: ['android', 'ios'],
        surum: '0.24.0',
        tarih: '2026-06-14',
        baslik: 'Yedekleme ve aktarım',
        aciklama:
            'Verilerinizi tek bir dosyaya yedekleyin ve dilediğiniz zaman geri yükleyin.',
        detayAciklama:
            'Tüm namaz kayıtlarınızı ve ayarlarınızı tek dokunuşla bir yedek dosyasına alabilirsiniz. Dosya bozulmaya karşı korunur ama parola içermez; güvendiğiniz bir yerde saklayın. Yeni bir cihaza geçtiğinizde akıllı sihirbaz, dosyanızı güvenle geri yükler ve mevcut kayıtlarınızla çakışan veriler korunur.',
        ikon: 'cloud-download-alt',
        hedefSayfa: 'YedeklemeAktarim',
        ctaEtiketi: 'Hemen yedekleyin',
        kartGoster: true,
        detaylar: [
            'Tek dokunuşla yedek oluşturun',
            'Akıllı sihirbazla güvenle geri yükleyin',
            'Çakışan kayıtlarınız korunur — veri kaybı olmaz',
        ],
    },
    {
        id: 'takvim-entegrasyonu',
        platformlar: ['android', 'ios'],
        surum: '0.22.0',
        tarih: '2026-06-05',
        baslik: 'Namaz vakitleri takviminizde',
        aciklama:
            'Seçtiğiniz namaz vakitlerini telefonunuzun takvimine otomatik etkinlik olarak ekleyebilirsiniz. Böylece günlük planınızı vakitlere göre rahatça yaparsınız.',
        detayAciklama:
            'Her vakit için etkinliğin ne zaman başlayacağını ve kaç dakika süreceğini ayrı ayrı belirleyebilirsiniz. Etkinlikler, eklediğiniz her gün için o günün gerçek namaz vakitlerine göre hesaplanır.',
        ikon: 'calendar-alt',
        hedefSayfa: 'TakvimAyarlari',
        ctaEtiketi: 'Hemen kurun',
        kartGoster: true,
        detaylar: [
            'Her vakit için süreyi ve başlangıcı (vakitte / çıkmadan önce / sonra) ayrı ayarlayın',
            'Dilediğiniz kadar gün ileriye, o günün gerçek vakitleriyle etkinlik oluşturun',
            'Takvim, tarih aralığı ve vakit seçerek istediğiniz etkinlikleri kolayca temizleyin',
        ],
    },
];

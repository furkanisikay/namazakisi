/**
 * "Bunu biliyor muydunuz?" bilgileri (yalnız Türkçe; öbür diller namaz sözlerini görür, `icerik/gununBilgisi.ts`).
 *
 * Her satır TDV İslâm Ansiklopedisi'nin adresi yazan maddesinden teyit edildi (islamansiklopedisi.org.tr/<madde>).
 * Cevap tek başına okunur: kilit ekranında soru görünmez. Yoruma açık hüküm, fazilet rivayeti ve öğüt girmez.
 */
export interface BilgiKaydi {
  id: string;
  soru: string;
  cevap: string;
  /** Ansiklopedi maddesi; ansiklopedi dışındaki bilgide `null` ve `kunye`. */
  madde: string | null;
  kunye?: string;
}

const b = (id: string, soru: string, cevap: string, madde: string | null, kunye?: string): BilgiKaydi => ({ id, soru, cevap, madde, kunye });

export const BILGI_HAVUZU: readonly BilgiKaydi[] = [
  // Kelimelerin anlamı
  b('namaz', '“Namaz” kelimesi ne demek?', '“Namaz” Farsçada “saygıyla eğilmek” demektir. Arapçası olan “salât” da “dua” anlamına gelir.', 'namaz'),
  b('ezan', '“Ezan” kelimesi ne demek?', '“Ezan” Arapçada “bildirmek, duyurmak, çağırmak” demektir.', 'ezan'),
  b('ruku', '“Rükû” kelimesi ne demek?', '“Rükû” kelimesi “eğilmek” demektir.', 'ruku'),
  b('secde', '“Secde” kelimesi ne demek?', '“Secde” kelimesi “boyun eğmek, alnı tevazuyla yere koymak” demektir.', 'secde'),
  b('kiyam', '“Kıyam” kelimesi ne demek?', '“Kıyam” kelimesi “doğrulmak, ayakta durmak” demektir.', 'kiyam'),
  b('rekat', '“Rekât” kelimesi nereden gelir?', '“Rekât” kelimesi “rükû” ile aynı kökten gelir.', 'rekat'),
  b('mescid', '“Mescid” ile “secde” arasında nasıl bir bağ var?', '“Mescid” ile “secde” aynı kökten gelir. Mescid, secde edilen yerdir.', 'secde'),
  b('cuma', '“Cuma” adı nereden gelir?', '“Cuma” adı “toplamak, bir araya getirmek” anlamındaki “cem” kökünden gelir.', 'cuma'),
  b('teravih', '“Teravih” adı nereden gelir?', '“Teravih” “dinlendirmek” anlamındaki “tervîha”nın çoğuludur. Adını dört rekâtta bir verilen aradan alır.', 'teravih'),
  b('vitir', '“Vitir” kelimesi ne demek?', '“Vitir” kelimesi “tek sayı” demektir.', 'vitir-namazi'),
  b('teheccud', '“Teheccüd” hangi iki zıt anlamı taşır?', '“Teheccüd” hem “uyumak” hem “uyanmak” anlamına gelen bir kelimedir.', 'teheccud'),
  b('abdest', '“Abdest” kelimesi ne demek?', '“Abdest” Farsça “âb” (su) ve “dest” (el) kelimelerinden oluşur, “el suyu” demektir.', 'abdest'),
  b('vudu', 'Abdestin Arapçası ne demek?', 'Abdestin Arapçası “vudû”dur. Bu kelime “güzellik ve temizlik” anlamına gelir.', 'abdest'),
  b('tekbir', '“Tekbir” kelimesi ne demek?', '“Tekbir” kelimesi “yüceltmek, büyük olduğunu kabul etmek” demektir.', 'tekbir'),
  b('tesbih', '“Tesbih” kelimesi hangi kökten gelir?', '“Tesbih” “suda hızla yüzüp mesafe almak” anlamındaki bir kökten gelir.', 'tesbih--allah'),
  b('hutbe', '“Hutbe” kelimesi ne demek?', '“Hutbe” kelimesi “bir topluluk karşısında yapılan etkileyici konuşma” demektir.', 'hutbe'),
  b('mushaf', '“Mushaf” kelimesi ne demek?', '“Mushaf” kelimesi “bir araya getirilip bağlanmış yazılı sayfalar” demektir.', 'mushaf'),
  b('imam', '“İmam” kelimesi ne demek?', '“İmam” kelimesi “kendisine uyulan kişi” demektir.', 'imamet'),
  b('mukabele', '“Mukabele” kelimesi ne demek?', '“Mukabele” kelimesi “iki şeyi birbiriyle karşılaştırmak” demektir.', 'mukabele--kuran'),
  b('mirac', '“Miraç” kelimesi ne demek?', '“Miraç” kelimesi “yükselme aracı, merdiven” demektir.', 'mirac'),
  b('hacerulesved', '“Hacerülesved” ne demek?', '“Hacerülesved” Arapçada “siyah taş” demektir. Tavafın başladığı yeri gösterir.', 'hacerulesved'),
  b('namazgah', '“Namazgâh” neresidir?', 'Açık havada namaz kılmaya ayrılmış yere “namazgâh” denir.', 'namazgah'),
  b('muezzin', 'Müezzin hangi iki işi yapar?', 'Müezzin, ezan okuyan ve kamet getiren kişidir.', 'muezzin'),
  // Kur'an'ı tanımak
  b('fatiha', '“Fâtiha” adı nereden gelir?', '“Fâtiha” adı “açmak, başlamak” anlamındaki bir kökten gelir.', 'fatiha-suresi'),
  b('elham', 'Fâtiha’ya neden “Elham” denir?', 'Fâtiha’nın bir adı da “Sûretü’l-hamd”dir. “Elham” bu adın Türkçede kısalmış hâlidir.', 'fatiha-suresi'),
  b('yedi', 'Hangi sureye “tekrarlanan yedi” denir?', 'Fâtiha yedi ayettir ve namazda tekrar tekrar okunur. Bu yüzden “tekrarlanan yedi” diye de anılır.', 'es-sebul-mesani'),
  b('sure-sayisi', 'Kur’an’da kaç sure var?', 'Kur’an’da 114 sure vardır.', 'sure'),
  b('en-uzun-sure', 'Kur’an’ın en uzun suresi hangisi?', 'Kur’an’ın en uzun suresi 286 ayetle Bakara suresidir.', 'bakara-suresi'),
  b('en-uzun-ayet', 'Kur’an’ın en uzun ayeti hangisi?', 'Kur’an’ın en uzun ayeti Bakara suresinin 282. ayetidir.', 'ayet'),
  b('uc-ayet', 'Kur’an’ın en kısa sureleri hangileri?', 'Kur’an’ın en kısa sureleri üçer ayetlik Asr, Kevser ve Nasr sureleridir.', 'sure'),
  b('tevbe', 'Hangi surenin başında besmele yok?', 'Kur’an’da başında besmele olmayan tek sure Tevbe suresidir.', 'besmele'),
  b('neml', 'Besmele hangi ayetin içinde geçer?', 'Besmele, Neml suresinin 30. ayetinin içinde de geçer.', 'besmele'),
  b('harfler', 'Kaç sure tek tek okunan harflerle başlar?', 'Yirmi dokuz sure “elif lâm mîm” gibi tek tek okunan harflerle başlar.', 'huruf-i-mukattaa'),
  b('ilk-ayetler', 'Kur’an’ın ilk inen ayetleri hangileri?', 'Kur’an’ın ilk inen ayetleri Alak suresinin ilk beş ayetidir.', 'alak-suresi'),
  b('ikra', 'İlk vahiy hangi kelimeyle başladı?', 'İlk vahiy “oku” anlamına gelen “ikra” kelimesiyle başladı.', 'alak-suresi'),
  b('meryem', 'Kur’an’da adı geçen tek kadın kim?', 'Kur’an’da adı geçen tek kadın Hz. Meryem’dir.', 'mubhematul-kuran'),
  b('arza', 'Ramazandaki mukabele geleneği nereden gelir?', 'Cebrâil her ramazan Peygamberimizle Kur’an’ı karşılıklı okurdu. Mukabele geleneği buna dayanır.', 'arza'),
  // Ezanın, kıblenin ve camilerin geçmişi
  b('ilk-ezan', 'İlk ezanı kim okudu?', 'İlk ezanı Medine’de, bir evin damından Bilâl-i Habeşî okudu.', 'ezan'),
  b('ezan-ruya', 'Ezanın sözleri nasıl öğrenildi?', 'Ezanın sözlerini Abdullah b. Zeyd rüyasında gördü, Peygamberimiz de onayladı.', 'abdullah-b-zeyd-b-salebe'),
  b('kible', 'Kâbe’den önce kıble neresiydi?', 'Müslümanlar hicretten sonra on altı on yedi ay kadar Kudüs’e döndü, sonra kıble Kâbe oldu.', 'kible'),
  b('kibleteyn', 'Hangi mescidin adı “iki kıbleli” demek?', 'Medine’deki Mescid-i Kıbleteyn’in adı “iki kıbleli mescid” demektir. Kıble orada namaz kılınırken değişti.', 'mescid-i-kibleteyn'),
  b('arube', 'Cuma gününün eski adı neydi?', 'İslâm’dan önce Araplar cuma gününe “arûbe” derdi.', 'arube'),
  b('ilk-cuma', 'Peygamberimiz ilk cuma namazını nerede kıldırdı?', 'Peygamberimiz ilk cuma namazını hicret yolculuğunda, Rânûnâ vadisinde kıldırdı.', 'salim-b-avf-beni-salim-b-avf'),
  b('bes-vakit', 'Beş vakit namaz ne zaman farz kılındı?', 'Beş vakit namaz, hicretten bir buçuk yıl kadar önce Miraç gecesinde farz kılındı.', 'namaz'),
  b('elli-vakit', 'Namaz ilk olarak kaç vakit farz kılındı?', 'Miraç hadisine göre namaz önce elli vakit farz kılındı, sonra beş vakte indirildi.', 'mirac'),
  b('cami', 'Hangi mescidlere “cami” denir?', 'Cuma namazı kılınan ve minberi olan mescidlere zamanla “cami” denmiştir.', 'cami'),
  b('mihrap', 'Mihrap ne işe yarar?', 'Mihrap kıble yönünü gösterir. İmam namazda orada durur.', 'mihrap'),
  b('minare', 'İlk minareler nerede yapıldı?', 'İslâm’ın ilk minareleri, 673’te Mısır’daki Amr b. Âs Camii’ne eklenen dört minare kabul edilir.', 'amr-b-as-camii'),
  b('hurma-kutugu', 'Minberden önce hutbe nasıl okunurdu?', 'Peygamberimiz, minber yapılmadan önce hutbeyi bir hurma kütüğüne dayanarak okurdu.', 'minber'),
  b('mescid-i-nebevi', 'Mescid-i Nebevî ilk yapıldığında nasıldı?', 'Mescid-i Nebevî’nin ilk duvarları kerpiçten, çatısı hurma kütüğü ve dallarındandı.', 'mescid-i-nebevi'),
  b('makam-i-ibrahim', 'Makâm-ı İbrâhim nedir?', 'Makâm-ı İbrâhim, Hz. İbrâhim’in Kâbe’yi yaparken üstüne çıktığı kabul edilen taştır.', 'makam-i-ibrahim'),
  b('mahya', 'Mahya nedir?', 'Mahya, ramazan gecelerinde minareler arasına ışıkla yazılan yazıdır.', 'mahya--ramazan'),
  // Gök ve vakitler
  b('muvakkit', 'Camilerin saatlerini eskiden kim ayarlardı?', 'Namaz vakti için kullanılan saatleri “muvakkit” ayarlardı. Çalıştığı yere “muvakkithâne” denirdi.', 'muvakkithane'),
  b('yalanci-sabah', '“Yalancı sabah” nedir?', 'Sabaha karşı doğuda yukarı doğru uzanan kısa süreli aydınlığa “yalancı sabah” denir.', 'fecir'),
  b('gercek-sabah', 'Sabah namazının vakti hangi ışıkla girer?', 'Sabah namazının vakti, doğu ufkunda yatay olarak yayılan aydınlıkla girer.', 'fecir'),
  b('safak', '“Şafak” günün hangi anıdır?', 'Âlimlerin çoğuna göre “şafak”, güneş battıktan sonra batı ufkunda kalan kızıllıktır.', 'safak'),
  b('zeval', '“Zeval” günün hangi anıdır?', '“Zeval”, güneşin tepe noktasından batıya dönmeye başladığı andır. Öğle vakti onunla girer.', 'vakit'),
  b('gunes-kabe', 'Güneş yılda kaç kez Kâbe’nin tam üstünden geçer?', 'Güneş yılda iki kez, mayıs sonunda ve temmuz ortasında Kâbe’nin tam üstünden geçer.', null, 'Astronomi hesabı'),
];

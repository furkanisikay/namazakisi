/**
 * Namazda okunanlar: Arapça metin ve Türkçe okunuş (Diyanet ilmihali, Hanefî). Satır = durakta nefes alınan yer.
 * Kur'an sûrelerinin Arapçası ve meali burada durmaz: `ayet` alanı Tanzil/QuranEnc paketine (`assets/rehber/ayetler.bin`)
 * bakar. Duaların anlamı sözlükte (`rehber.sayfa.anlam`). Başka dillerin okunuşu Arapçadan üretilir (`okunus.ts`).
 */
export type Satir = { ar?: string; tr: string; ayet?: string };

const BARIK = [
  { ar: 'اَللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ', tr: 'Allâhümme bârik alâ Muhammedin ve alâ âli Muhammed' },
  { ar: 'كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ', tr: 'kemâ bârekte alâ İbrâhîme ve alâ âli İbrâhîm' },
  { ar: 'إِنَّكَ حَمِيدٌ مَجِيدٌ', tr: 'inneke hamîdün mecîd' },
];
const CENAZE_BAS = [
  { ar: 'اَللَّهُمَّ اغْفِرْ لِحَيِّنَا وَمَيِّتِنَا وَشَاهِدِنَا وَغَائِبِنَا', tr: 'Allâhümmağfir lihayyinâ ve meyyitinâ ve şâhidinâ ve gâibinâ' },
  { ar: 'وَذَكَرِنَا وَأُنْثَانَا وَصَغِيرِنَا وَكَبِيرِنَا', tr: 've zekerinâ ve ünsânâ ve sagîrinâ ve kebîrinâ' },
  { ar: 'اَللَّهُمَّ مَنْ أَحْيَيْتَهُ مِنَّا فَأَحْيِهِ عَلَى الْإِسْلَامِ', tr: 'Allâhümme men ahyeytehû minnâ fe ahyihî ale’l-islâm' },
];
const CENAZE_IMAN = { ar: 'وَمَنْ تَوَفَّيْتَهُ مِنَّا فَتَوَفَّهُ عَلَى الْإِيمَانِ', tr: 've men teveffeytehû minnâ fe teveffehû ale’l-îmân' };
const RAHMET = { ar: 'بِرَحْمَتِكَ يَا أَرْحَمَ الرَّاحِمِينَ', tr: 'bi rahmetike yâ erhame’r-râhimîn' };
const SUBHANEKE = [
  { ar: 'سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ', tr: 'Sübhânekellâhümme ve bihamdik' },
  { ar: 'وَتَبَارَكَ اسْمُكَ وَتَعَالَى جَدُّكَ', tr: 've tebârekesmük, ve teâlâ ceddük' },
  { ar: 'وَلَا إِلٰهَ غَيْرُكَ', tr: 've lâ ilâhe gayruk' },
];
const HAMD = { ar: 'آمِينَ وَالْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', tr: 'âmîn, ve’l-hamdü lillâhi rabbi’l-âlemîn' };
const SALAVAT = { ar: 'اَللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِ سَيِّدِنَا مُحَمَّدٍ', tr: 'Allâhümme salli alâ seyyidinâ Muhammedin ve alâ âli seyyidinâ Muhammed' };
const TEHLIL = [
  { ar: 'لَا إِلٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ', tr: 'Lâ ilâhe illallâhü vahdehû lâ şerîke leh' },
  { ar: 'لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ', tr: 'lehü’l-mülkü ve lehü’l-hamd' },
  { ar: 'وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', tr: 've hüve alâ külli şey’in kadîr' },
];
const SEHADET = { ar: 'أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللَّهُ', tr: 'Eşhedü en lâ ilâhe illallâh' };
const CENNET = { ar: 'اَللَّهُمَّ أَدْخِلْنَا الْجَنَّةَ مَعَ الْأَبْرَارِ', tr: 'Allâhümme edhılne’l-cennete mea’l-ebrâr' };
// Tercümân-ı İsm-i A‘zam: her satırda iki isim, ardından aynı dua
const TERCUMAN: Satir[] = [
  ['اللَّهُ', 'Allâh', 'رَحْمٰنُ', 'rahmân'], ['رَحِيمُ', 'rahîm', 'كَرِيمُ', 'kerîm'], ['حَمِيدُ', 'hamîd', 'حَكِيمُ', 'hakîm'], ['مَجِيدُ', 'mecîd', 'مَلِكُ', 'melik'],
  ['قُدُّوسُ', 'kuddûs', 'سَلَامُ', 'selâm'], ['مُؤْمِنُ', 'mü’min', 'مُهَيْمِنُ', 'müheymin'], ['عَزِيزُ', 'azîz', 'جَبَّارُ', 'cebbâr'], ['مُتَكَبِّرُ', 'mütekebbir', 'خَالِقُ', 'hâlik'],
  ['أَوَّلُ', 'evvel', 'آخِرُ', 'âhir'], ['ظَاهِرُ', 'zâhir', 'بَاطِنُ', 'bâtın'], ['بَارِئُ', 'bâri’', 'مُصَوِّرُ', 'musavvir'], ['تَوَّابُ', 'tevvâb', 'وَهَّابُ', 'vehhâb'],
  ['بَاعِثُ', 'bâis', 'وَارِثُ', 'vâris'], ['قَدِيمُ', 'kadîm', 'مُقِيمُ', 'mukîm'], ['فَرْدُ', 'ferd', 'وِتْرُ', 'vitr'], ['نُورُ', 'nûr', 'سَتَّارُ', 'settâr'],
  ['جَلِيلُ', 'celîl', 'جَمِيلُ', 'cemîl'], ['قَاهِرُ', 'kâhir', 'قَادِرُ', 'kâdir'], ['مَلِيكُ', 'melîk', 'مُقْتَدِرُ', 'muktedir'], ['عَلِيمُ', 'alîm', 'عَلَّامُ', 'allâm'],
  ['عَظِيمُ', 'azîm', 'غَفُورُ', 'gafûr'], ['حَلِيمُ', 'halîm', 'وَدُودُ', 'vedûd'], ['شَهِيدُ', 'şehîd', 'شَاهِدُ', 'şâhid'], ['كَبِيرُ', 'kebîr', 'مُتَعَالُ', 'müteâl'],
  ['نُورُ', 'nûr', 'لَطِيفُ', 'latîf'], ['سَمِيعُ', 'semî‘', 'كَفِيلُ', 'kefîl'], ['قَرِيبُ', 'karîb', 'بَصِيرُ', 'basîr'], ['حَقُّ', 'hakk', 'مُبِينُ', 'mübîn'],
  ['رَؤُوفُ', 'raûf', 'رَحِيمُ', 'rahîm'], ['طَاهِرُ', 'tâhir', 'مُطَهِّرُ', 'mutahhir'], ['مُجَمِّلُ', 'mücemmil', 'مُفَضِّلُ', 'mufaddıl'], ['مُظْهِرُ', 'muzhir', 'مُنْعِمُ', 'mün‘im'],
  ['دَيَّانُ', 'deyyân', 'سُلْطَانُ', 'sultân'], ['حَنَّانُ', 'hannân', 'مَنَّانُ', 'mennân'], ['أَحَدُ', 'ehad', 'صَمَدُ', 'samed'], ['حَيُّ', 'hayy', 'قَيُّومُ', 'kayyûm'],
  ['عَدْلُ', 'adl', 'حَكَمُ', 'hakem'], ['فَرْدُ', 'ferd', 'قُدُّوسُ', 'kuddûs'],
].flatMap(([ar1, tr1, ar2, tr2]) => [
  { ar: `سُبْحَانَكَ يَا ${ar1} تَعَالَيْتَ يَا ${ar2}`, tr: `Sübhâneke yâ ${tr1}, teâleyte yâ ${tr2}` },
  { ar: 'أَجِرْنَا مِنَ النَّارِ بِعَفْوِكَ يَا رَحْمٰنُ', tr: 'ecirnâ mine’n-nâri bi afvike yâ rahmân' },
]);
const esma = (...ad: [string, string][]): Satir => ({ ar: ad.map((a) => `يَا ${a[0]} يَا اللَّهُ`).join(' '), tr: ad.map((a) => `yâ ${a[1]} yâ Allâh`).join(', ').replace(/^y/, 'Y') });
const ayetler = (no: number, ilk: number, ...tr: string[]): Satir[] => tr.map((t, i) => ({ tr: t, ayet: `${no}:${ilk + i}` }));
const sure = (no: number, ...tr: string[]) => ayetler(no, 1, ...tr);

export const OKUMALAR = {
  tekbir: [{ ar: 'اَللَّهُ أَكْبَرُ', tr: 'Allâhü ekber' }],
  subhaneke: SUBHANEKE,
  subhanekeCenaze: [...SUBHANEKE.slice(0, 2), { ar: 'وَجَلَّ ثَنَاؤُكَ', tr: 've celle senâük' }, SUBHANEKE[2]],
  euzuBesmele: [
    { ar: 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ', tr: 'Eûzü billâhi mine’ş-şeytâni’r-racîm' },
    { ar: 'بِسْمِ اللَّهِ الرَّحْمٰنِ الرَّحِيمِ', tr: 'Bismillâhi’r-rahmâni’r-rahîm' },
  ],
  besmele: [{ ar: 'بِسْمِ اللَّهِ الرَّحْمٰنِ الرَّحِيمِ', tr: 'Bismillâhi’r-rahmâni’r-rahîm' }],
  amin: [{ ar: 'آمِينَ', tr: 'Âmîn' }],
  ruku: [{ ar: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ', tr: 'Sübhâne rabbiye’l-azîm' }],
  semi: [{ ar: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ', tr: 'Semiallâhü limen hamideh' }],
  rabbena: [{ ar: 'رَبَّنَا لَكَ الْحَمْدُ', tr: 'Rabbenâ leke’l-hamd' }],
  secde: [{ ar: 'سُبْحَانَ رَبِّيَ الْأَعْلَى', tr: 'Sübhâne rabbiye’l-a‘lâ' }],
  tahiyyat: [
    { ar: 'اَلتَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ', tr: 'Ettehiyyâtü lillâhi vessalevâtü vettayyibât' },
    { ar: 'اَلسَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ', tr: 'Esselâmü aleyke eyyühe’n-nebiyyü ve rahmetullâhi ve berekâtüh' },
    { ar: 'اَلسَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ', tr: 'Esselâmü aleynâ ve alâ ibâdillâhi’s-sâlihîn' },
  ],
  sehadet: [
    SEHADET,
    { ar: 'وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ', tr: 've eşhedü enne Muhammeden abdühû ve resûlüh' },
  ],
  salli: [
    { ar: 'اَللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ', tr: 'Allâhümme salli alâ Muhammedin ve alâ âli Muhammed' },
    { ar: 'كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ', tr: 'kemâ salleyte alâ İbrâhîme ve alâ âli İbrâhîm' },
    BARIK[2],
  ],
  barik: BARIK,
  rabbenaAtina: [
    { ar: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', tr: 'Rabbenâ âtinâ fi’d-dünyâ haseneten ve fi’l-âhireti haseneten ve kınâ azâbe’n-nâr' },
    RAHMET,
  ],
  rabbenagfirli: [{ tr: 'Rabbenağfir lî ve livâlideyye ve lilmü’minîne yevme yekûmü’l-hisâb', ayet: '14:41' }],
  selam: [{ ar: 'اَلسَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ', tr: 'Esselâmü aleyküm ve rahmetullâh' }],
  kunut1: [
    { ar: 'اَللَّهُمَّ إِنَّا نَسْتَعِينُكَ وَنَسْتَغْفِرُكَ وَنَسْتَهْدِيكَ', tr: 'Allâhümme innâ nesteînüke ve nestağfiruke ve nestehdîk' },
    { ar: 'وَنُؤْمِنُ بِكَ وَنَتُوبُ إِلَيْكَ وَنَتَوَكَّلُ عَلَيْكَ', tr: 've nü’minü bike ve netûbü ileyke ve netevekkelü aleyk' },
    { ar: 'وَنُثْنِي عَلَيْكَ الْخَيْرَ كُلَّهُ نَشْكُرُكَ وَلَا نَكْفُرُكَ', tr: 've nüsnî aleyke’l-hayra küllehû neşküruke ve lâ nekfüruk' },
    { ar: 'وَنَخْلَعُ وَنَتْرُكُ مَنْ يَفْجُرُكَ', tr: 've nahleu ve netrükü men yefcüruk' },
  ],
  kunut2: [
    { ar: 'اَللَّهُمَّ إِيَّاكَ نَعْبُدُ وَلَكَ نُصَلِّي وَنَسْجُدُ', tr: 'Allâhümme iyyâke na‘büdü ve leke nüsallî ve nescüd' },
    { ar: 'وَإِلَيْكَ نَسْعَى وَنَحْفِدُ', tr: 've ileyke nes‘â ve nahfid' },
    { ar: 'نَرْجُو رَحْمَتَكَ وَنَخْشَى عَذَابَكَ', tr: 'nercû rahmeteke ve nahşâ azâbek' },
    { ar: 'إِنَّ عَذَابَكَ بِالْكُفَّارِ مُلْحِقٌ', tr: 'inne azâbeke bi’l-küffâri mülhık' },
  ],
  cenazeErkek: [
    ...CENAZE_BAS,
    CENAZE_IMAN,
    { ar: 'وَخُصَّ هٰذَا الْمَيِّتَ بِالرَّوْحِ وَالرَّاحَةِ وَالْمَغْفِرَةِ وَالرِّضْوَانِ', tr: 've hussa hâze’l-meyyite bi’r-ravhi ve’r-râhati ve’l-mağfireti ve’r-rıdvân' },
    { ar: 'اَللَّهُمَّ إِنْ كَانَ مُحْسِنًا فَزِدْ فِي إِحْسَانِهِ', tr: 'Allâhümme in kâne muhsinen fe zid fî ihsânih' },
    { ar: 'وَإِنْ كَانَ مُسِيئًا فَتَجَاوَزْ عَنْهُ', tr: 've in kâne müsîen fe tecâvez anh' },
    { ar: 'وَلَقِّهِ الْأَمْنَ وَالْبُشْرَى وَالْكَرَامَةَ وَالزُّلْفَى', tr: 've lakkıhi’l-emne ve’l-büşrâ ve’l-kerâmete ve’z-zülfâ' },
    RAHMET,
  ],
  cenazeKadin: [
    ...CENAZE_BAS,
    CENAZE_IMAN,
    { ar: 'وَخُصَّ هٰذِهِ الْمَيِّتَةَ بِالرَّوْحِ وَالرَّاحَةِ وَالْمَغْفِرَةِ وَالرِّضْوَانِ', tr: 've hussa hâzihi’l-meyyitete bi’r-ravhi ve’r-râhati ve’l-mağfireti ve’r-rıdvân' },
    { ar: 'اَللَّهُمَّ إِنْ كَانَتْ مُحْسِنَةً فَزِدْ فِي إِحْسَانِهَا', tr: 'Allâhümme in kânet muhsineten fe zid fî ihsânihâ' },
    { ar: 'وَإِنْ كَانَتْ مُسِيئَةً فَتَجَاوَزْ عَنْهَا', tr: 've in kânet müsîeten fe tecâvez anhâ' },
    { ar: 'وَلَقِّهَا الْأَمْنَ وَالْبُشْرَى وَالْكَرَامَةَ وَالزُّلْفَى', tr: 've lakkıha’l-emne ve’l-büşrâ ve’l-kerâmete ve’z-zülfâ' },
    RAHMET,
  ],
  cenazeOglan: [
    ...CENAZE_BAS,
    { ar: 'اَللَّهُمَّ اجْعَلْهُ لَنَا فَرَطًا', tr: 'Allâhümmec‘alhü lenâ feratâ' },
    { ar: 'اَللَّهُمَّ اجْعَلْهُ لَنَا أَجْرًا وَذُخْرًا', tr: 'Allâhümmec‘alhü lenâ ecren ve zuhrâ' },
    { ar: 'اَللَّهُمَّ اجْعَلْهُ لَنَا شَافِعًا مُشَفَّعًا', tr: 'Allâhümmec‘alhü lenâ şâfian müşeffeâ' },
  ],
  // ilmihaldeki erkek çocuk duasının kız çocuğa göre söylenişi (yalnız zamir ve sıfat eki değişir)
  cenazeKiz: [
    ...CENAZE_BAS,
    { ar: 'اَللَّهُمَّ اجْعَلْهَا لَنَا فَرَطًا', tr: 'Allâhümmec‘alhâ lenâ feratâ' },
    { ar: 'اَللَّهُمَّ اجْعَلْهَا لَنَا أَجْرًا وَذُخْرًا', tr: 'Allâhümmec‘alhâ lenâ ecren ve zuhrâ' },
    { ar: 'اَللَّهُمَّ اجْعَلْهَا لَنَا شَافِعَةً مُشَفَّعَةً', tr: 'Allâhümmec‘alhâ lenâ şâfiaten müşeffeah' },
  ],
  tesbihNamazi: [{ ar: 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلٰهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ', tr: 'Sübhânallâhi ve’l-hamdü lillâhi ve lâ ilâhe illallâhü vallâhü ekber' }],
  tesrik: [
    { ar: 'اَللَّهُ أَكْبَرُ اَللَّهُ أَكْبَرُ', tr: 'Allâhü ekber, Allâhü ekber' },
    { ar: 'لَا إِلٰهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ', tr: 'lâ ilâhe illallâhü vallâhü ekber' },
    { ar: 'اَللَّهُ أَكْبَرُ وَلِلَّهِ الْحَمْدُ', tr: 'Allâhü ekber ve lillâhi’l-hamd' },
  ],
  entesselam: [
    { ar: 'اَللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ', tr: 'Allâhümme ente’s-selâmü ve minke’s-selâm' },
    { ar: 'تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ', tr: 'tebârekte yâ ze’l-celâli ve’l-ikrâm' },
  ],
  salavat: [SALAVAT],
  tesbihGiris: [
    { ar: 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلٰهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ', tr: 'Sübhânallâhi ve’l-hamdü lillâhi ve lâ ilâhe illallâhü vallâhü ekber' },
    { ar: 'وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ', tr: 've lâ havle ve lâ kuvvete illâ billâhi’l-aliyyi’l-azîm' },
  ],
  ayetelKursi: [
    {
      tr: 'Allâhü lâ ilâhe illâ hüve’l-hayyü’l-kayyûm, lâ te’huzühû sinetün ve lâ nevm, lehû mâ fi’s-semâvâti ve mâ fi’l-ard, men zellezî yeşfeu indehû illâ bi iznih, ya‘lemü mâ beyne eydîhim ve mâ halfehüm, ve lâ yühîtûne bi şey’in min ilmihî illâ bimâ şâe, vesia kürsiyyühü’s-semâvâti ve’l-ard, ve lâ yeûdühû hıfzuhümâ ve hüve’l-aliyyü’l-azîm',
      ayet: '2:255',
    },
  ],
  subhanallah: [{ ar: 'سُبْحَانَ اللَّهِ', tr: 'Sübhânallâh' }],
  elhamdulillah: [{ ar: 'اَلْحَمْدُ لِلَّهِ', tr: 'Elhamdü lillâh' }],
  allahuekber: [{ ar: 'اَللَّهُ أَكْبَرُ', tr: 'Allâhü ekber' }],
  tehlil: TEHLIL,
  // küçük ve büyük tesbihatta eklenenler
  istigfar: [{ ar: 'أَسْتَغْفِرُ اللَّهَ', tr: 'Estağfirullâh' }],
  munciye: [
    SALAVAT,
    { ar: 'صَلَاةً تُنْجِينَا بِهَا مِنْ جَمِيعِ الْأَهْوَالِ وَالْآفَاتِ', tr: 'salâten tüncînâ bihâ min cemîi’l-ehvâli ve’l-âfât' },
    { ar: 'وَتَقْضِي لَنَا بِهَا جَمِيعَ الْحَاجَاتِ', tr: 've takdî lenâ bihâ cemîa’l-hâcât' },
    { ar: 'وَتُطَهِّرُنَا بِهَا مِنْ جَمِيعِ السَّيِّئَاتِ', tr: 've tütahhirunâ bihâ min cemîi’s-seyyiât' },
    { ar: 'وَتَرْفَعُنَا بِهَا عِنْدَكَ أَعْلَى الدَّرَجَاتِ', tr: 've terfeunâ bihâ indeke a‘le’d-derecât' },
    { ar: 'وَتُبَلِّغُنَا بِهَا أَقْصَى الْغَايَاتِ', tr: 've tübelliğunâ bihâ aksa’l-gâyât' },
    { ar: 'مِنْ جَمِيعِ الْخَيْرَاتِ فِي الْحَيَاةِ وَبَعْدَ الْمَمَاتِ', tr: 'min cemîi’l-hayrâti fi’l-hayâti ve ba‘de’l-memât' },
    { ar: 'آمِينَ يَا مُجِيبَ الدَّعَوَاتِ وَالْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', tr: 'âmîn yâ mücîbe’d-daavâti ve’l-hamdü lillâhi rabbi’l-âlemîn' },
  ],
  nukaddimu: [
    { ar: 'اَللَّهُمَّ إِنَّا نُقَدِّمُ إِلَيْكَ بَيْنَ يَدَيْ كُلِّ نَفَسٍ وَلَمْحَةٍ وَلَحْظَةٍ', tr: 'Allâhümme innâ nukaddimü ileyke beyne yedey külli nefesin ve lemhatin ve lahzah' },
    { ar: 'وَطَرْفَةٍ يَطْرِفُ بِهَا أَهْلُ السَّمَاوَاتِ وَأَهْلُ الْأَرَضِينَ', tr: 've tarfetin yatrifü bihâ ehlü’s-semâvâti ve ehlü’l-aradîn' },
    { ar: 'شَهَادَةً أَشْهَدُ أَنْ', tr: 'şehâdeten eşhedü en' },
  ],
  tehlilUzun: [
    TEHLIL[0],
    { ar: 'لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ يُحْيِي وَيُمِيتُ', tr: 'lehü’l-mülkü ve lehü’l-hamdü yuhyî ve yümît' },
    { ar: 'وَهُوَ حَيٌّ لَا يَمُوتُ بِيَدِهِ الْخَيْرُ', tr: 've hüve hayyün lâ yemûtü bi yedihi’l-hayr' },
    TEHLIL[2],
  ],
  masir: [{ ar: 'وَإِلَيْهِ الْمَصِيرُ', tr: 've ileyhi’l-masîr' }],
  ecirna: [{ ar: 'اَللَّهُمَّ أَجِرْنَا مِنَ النَّارِ', tr: 'Allâhümme ecirnâ mine’n-nâr' }],
  cennet: [CENNET],
  falem: [{ ar: 'فَاعْلَمْ أَنَّهُ', tr: 'Fa‘lem ennehû' }],
  tevhid: [{ ar: 'لَا إِلٰهَ إِلَّا اللَّهُ', tr: 'Lâ ilâhe illallâh' }],
  tevhidSon: [{ ar: 'مُحَمَّدٌ رَسُولُ اللَّهِ صَلَّى اللَّهُ تَعَالَى عَلَيْهِ وَسَلَّمَ', tr: 'Muhammedün resûlullâhi sallallâhü teâlâ aleyhi ve sellem' }],
  melik: [
    { ar: 'لَا إِلٰهَ إِلَّا اللَّهُ الْمَلِكُ الْحَقُّ الْمُبِينُ', tr: 'Lâ ilâhe illallâhü’l-melikü’l-hakku’l-mübîn' },
    { ar: 'مُحَمَّدٌ رَسُولُ اللَّهِ صَادِقُ الْوَعْدِ الْأَمِينُ', tr: 'Muhammedün resûlullâhi sâdiku’l-va‘di’l-emîn' },
  ],
  salavatAyeti: [
    ...ayetler(33, 56, 'İnnallâhe ve melâiketehû yusallûne ale’n-nebiyyi yâ eyyühellezîne âmenû sallû aleyhi ve sellimû teslîmâ'),
    { ar: 'لَبَّيْكَ', tr: 'Lebbeyk' },
  ],
  salavatSifa: [
    SALAVAT,
    { ar: 'بِعَدَدِ كُلِّ دَاءٍ وَدَوَاءٍ', tr: 'bi adedi külli dâin ve devâ’' },
    { ar: 'وَبَارِكْ وَسَلِّمْ عَلَيْهِ وَعَلَيْهِمْ كَثِيرًا', tr: 've bârik ve sellim aleyhi ve aleyhim kesîrâ' },
  ],
  salavatSon: [
    { ar: 'صَلِّ وَسَلِّمْ يَا رَبِّ عَلَى حَبِيبِكَ مُحَمَّدٍ', tr: 'Salli ve sellim yâ rabbi alâ habîbike Muhammed' },
    { ar: 'وَعَلَى جَمِيعِ الْأَنْبِيَاءِ وَالْمُرْسَلِينَ', tr: 've alâ cemîi’l-enbiyâi ve’l-mürselîn' },
    { ar: 'وَعَلَى آلِ كُلٍّ وَصَحْبِ كُلٍّ أَجْمَعِينَ', tr: 've alâ âli küllin ve sahbi küllin ecmaîn' },
    HAMD,
  ],
  elfu: [
    { ar: 'أَلْفُ أَلْفِ صَلَاةٍ وَأَلْفُ أَلْفِ سَلَامٍ عَلَيْكَ يَا رَسُولَ اللَّهِ', tr: 'Elfü elfi salâtin ve elfü elfi selâmin aleyke yâ resûlallâh' },
    { ar: 'أَلْفُ أَلْفِ صَلَاةٍ وَأَلْفُ أَلْفِ سَلَامٍ عَلَيْكَ يَا حَبِيبَ اللَّهِ', tr: 'Elfü elfi salâtin ve elfü elfi selâmin aleyke yâ habîballâh' },
    { ar: 'أَلْفُ أَلْفِ صَلَاةٍ وَأَلْفُ أَلْفِ سَلَامٍ عَلَيْكَ يَا أَمِينَ وَحْيِ اللَّهِ', tr: 'Elfü elfi salâtin ve elfü elfi selâmin aleyke yâ emîne vahyillâh' },
  ],
  escar: [
    { ar: 'اَللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِهِ وَأَصْحَابِهِ', tr: 'Allâhümme salli ve sellim ve bârik alâ seyyidinâ Muhammedin ve alâ âlihî ve ashâbih' },
    { ar: 'بِعَدَدِ أَوْرَاقِ الْأَشْجَارِ وَأَمْوَاجِ الْبِحَارِ وَقَطَرَاتِ الْأَمْطَارِ', tr: 'bi adedi evrâkı’l-eşcâri ve emvâci’l-bihâri ve katarâti’l-emtâr' },
    { ar: 'وَاغْفِرْ لَنَا وَارْحَمْنَا وَالْطُفْ بِنَا يَا إِلٰهَنَا بِكُلِّ صَلَاةٍ مِنْهَا', tr: 'vağfir lenâ verhamnâ veltuf binâ yâ ilâhenâ bi külli salâtin minhâ' },
    SEHADET,
    { ar: 'وَأَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللَّهِ صَلَّى اللَّهُ تَعَالَى عَلَيْهِ وَسَلَّمَ', tr: 've eşhedü enne Muhammeden resûlullâhi sallallâhü teâlâ aleyhi ve sellem' },
  ],
  tercuman: [
    ...TERCUMAN,
    { ar: 'سُبْحَانَكَ آهِيًّا شَرَاهِيًّا تَعَالَيْتَ لَا إِلٰهَ إِلَّا أَنْتَ', tr: 'Sübhâneke âhiyyen şerâhiyyen, teâleyte lâ ilâhe illâ ent' },
    TERCUMAN[1],
    CENNET,
    { ar: 'بِشَفَاعَةِ نَبِيِّكَ الْمُخْتَارِ', tr: 'bi şefâati nebiyyike’l-muhtâr' },
    HAMD,
  ],
  ismiazam: [
    esma(['جَمِيلُ', 'cemîlü'], ['قَرِيبُ', 'karîbü'], ['مُجِيبُ', 'mücîbü'], ['حَبِيبُ', 'habîbü'], ['رَؤُوفُ', 'raûfü'], ['عَطُوفُ', 'atûfü']),
    esma(['مَعْرُوفُ', 'ma‘rûfü'], ['لَطِيفُ', 'latîfü'], ['عَظِيمُ', 'azîmü'], ['حَنَّانُ', 'hannânü'], ['مَنَّانُ', 'mennânü'], ['دَيَّانُ', 'deyyânü']),
    esma(['سُبْحَانُ', 'sübhânü'], ['أَمَانُ', 'emânü'], ['بُرْهَانُ', 'bürhânü'], ['سُلْطَانُ', 'sultânü'], ['مُسْتَعَانُ', 'müsteânü'], ['مُحْسِنُ', 'muhsinü']),
    esma(['مُتَعَالُ', 'müteâlü'], ['رَحْمٰنُ', 'rahmânü'], ['رَحِيمُ', 'rahîmü'], ['كَرِيمُ', 'kerîmü'], ['مَجِيدُ', 'mecîdü'], ['فَرْدُ', 'ferdü']),
    esma(['وِتْرُ', 'vitrü'], ['أَحَدُ', 'ehadü'], ['صَمَدُ', 'samedü'], ['مَحْمُودُ', 'mahmûdü'], ['صَادِقَ الْوَعْدِ', 'sâdika’l-va‘di'], ['عَلِيُّ', 'aliyyü']),
    esma(['غَنِيُّ', 'ganiyyü'], ['شَافِي', 'şâfî'], ['كَافِي', 'kâfî'], ['مُعَافِي', 'muâfî'], ['بَاقِي', 'bâkî'], ['هَادِي', 'hâdî']),
    esma(['قَادِرُ', 'kâdirü'], ['سَاتِرُ', 'sâtirü'], ['قَهَّارُ', 'kahhârü'], ['جَبَّارُ', 'cebbârü'], ['غَفَّارُ', 'gaffârü'], ['فَتَّاحُ', 'fettâhu']),
  ],
  ismiazamDua: [
    { ar: 'يَا رَبَّ السَّمَاوَاتِ وَالْأَرْضِ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ', tr: 'Yâ rabbe’s-semâvâti ve’l-ardı yâ ze’l-celâli ve’l-ikrâm' },
    { ar: 'أَسْأَلُكَ بِحَقِّ هٰذِهِ الْأَسْمَاءِ كُلِّهَا', tr: 'es’elüke bi hakkı hâzihi’l-esmâi küllihâ' },
    { ar: 'أَنْ تُصَلِّيَ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ', tr: 'en tüsalliye alâ seyyidinâ Muhammedin ve alâ âli Muhammed' },
    { ar: 'وَارْحَمْ مُحَمَّدًا كَمَا صَلَّيْتَ وَسَلَّمْتَ وَبَارَكْتَ وَرَحِمْتَ وَتَرَحَّمْتَ', tr: 'verham Muhammeden kemâ salleyte ve sellemte ve bârekte ve rahimte ve terahhamt' },
    { ar: 'عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ فِي الْعَالَمِينَ', tr: 'alâ İbrâhîme ve alâ âli İbrâhîme fi’l-âlemîn' },
    { ar: 'رَبَّنَا إِنَّكَ حَمِيدٌ مَجِيدٌ', tr: 'rabbenâ inneke hamîdün mecîd' },
    RAHMET,
    HAMD,
  ],
  gufraneke: [{ ar: 'غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ', tr: 'Gufrâneke rabbenâ ve ileyke’l-masîr' }],
  hacet: [
    { ar: 'لَا إِلٰهَ إِلَّا اللَّهُ الْحَلِيمُ الْكَرِيمُ', tr: 'Lâ ilâhe illallâhü’l-halîmü’l-kerîm' },
    { ar: 'سُبْحَانَ اللَّهِ رَبِّ الْعَرْشِ الْعَظِيمِ', tr: 'Sübhânallâhi rabbi’l-arşi’l-azîm' },
    { ar: 'اَلْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', tr: 'Elhamdü lillâhi rabbi’l-âlemîn' },
    { ar: 'أَسْأَلُكَ مُوجِبَاتِ رَحْمَتِكَ وَعَزَائِمَ مَغْفِرَتِكَ', tr: 'Es’elüke mûcibâti rahmetike ve azâime mağfiretik' },
    { ar: 'وَالْعِصْمَةَ مِنْ كُلِّ ذَنْبٍ وَالْغَنِيمَةَ مِنْ كُلِّ بِرٍّ وَالسَّلَامَةَ مِنْ كُلِّ إِثْمٍ', tr: 've’l-ismete min külli zenbin ve’l-ganîmete min külli birrin ve’s-selâmete min külli ism' },
    { ar: 'لَا تَدَعْ لِي ذَنْبًا إِلَّا غَفَرْتَهُ وَلَا هَمًّا إِلَّا فَرَّجْتَهُ', tr: 'lâ teda‘ lî zenben illâ gaferteh, ve lâ hemmen illâ ferrecteh' },
    { ar: 'وَلَا حَاجَةً هِيَ لَكَ رِضًا إِلَّا قَضَيْتَهَا', tr: 've lâ hâceten hiye leke rıdan illâ kadaytehâ' },
    { ar: 'يَا أَرْحَمَ الرَّاحِمِينَ', tr: 'yâ erhame’r-râhimîn' },
  ],
  // İlmihal bu duanın yalnız anlamını verir, Arapçası Buhârî'nin rivayetidir (Teheccüd 25, no 1166)
  istihare: [
    { ar: 'اَللَّهُمَّ إِنِّي أَسْتَخِيرُكَ بِعِلْمِكَ وَأَسْتَقْدِرُكَ بِقُدْرَتِكَ', tr: 'Allâhümme innî estehîruke bi ilmike ve estakdiruke bi kudretik' },
    { ar: 'وَأَسْأَلُكَ مِنْ فَضْلِكَ الْعَظِيمِ', tr: 've es’elüke min fadlike’l-azîm' },
    { ar: 'فَإِنَّكَ تَقْدِرُ وَلَا أَقْدِرُ وَتَعْلَمُ وَلَا أَعْلَمُ وَأَنْتَ عَلَّامُ الْغُيُوبِ', tr: 'fe inneke takdiru ve lâ akdiru ve ta‘lemü ve lâ a‘lemü ve ente allâmü’l-guyûb' },
    { ar: 'اَللَّهُمَّ إِنْ كُنْتَ تَعْلَمُ أَنَّ هٰذَا الْأَمْرَ خَيْرٌ لِي', tr: 'Allâhümme in künte ta‘lemü enne hâze’l-emra hayrun lî' },
    { ar: 'فِي دِينِي وَمَعَاشِي وَعَاقِبَةِ أَمْرِي', tr: 'fî dînî ve meâşî ve âkıbeti emrî' },
    { ar: 'فَاقْدُرْهُ لِي وَيَسِّرْهُ لِي ثُمَّ بَارِكْ لِي فِيهِ', tr: 'fakdurhü lî ve yessirhü lî sümme bârik lî fîh' },
    { ar: 'وَإِنْ كُنْتَ تَعْلَمُ أَنَّ هٰذَا الْأَمْرَ شَرٌّ لِي', tr: 've in künte ta‘lemü enne hâze’l-emra şerrun lî' },
    { ar: 'فِي دِينِي وَمَعَاشِي وَعَاقِبَةِ أَمْرِي', tr: 'fî dînî ve meâşî ve âkıbeti emrî' },
    { ar: 'فَاصْرِفْهُ عَنِّي وَاصْرِفْنِي عَنْهُ', tr: 'fasrifhü annî vasrifnî anh' },
    { ar: 'وَاقْدُرْ لِيَ الْخَيْرَ حَيْثُ كَانَ ثُمَّ أَرْضِنِي بِهِ', tr: 'vakdur liye’l-hayra haysü kâne sümme ardınî bih' },
  ],
  // büyük tesbihatın sonunda okunan âyetler
  amenerresulu: ayetler(
    2,
    285,
    'Âmene’r-resûlü bimâ ünzile ileyhi min rabbihî ve’l-mü’minûn, küllün âmene billâhi ve melâiketihî ve kütübihî ve rusülih, lâ nüferriku beyne ehadin min rusülih, ve kâlû semi‘nâ ve eta‘nâ gufrâneke rabbenâ ve ileyke’l-masîr',
    'Lâ yükellifullâhü nefsen illâ vus‘ahâ, lehâ mâ kesebet ve aleyhâ mektesebet, rabbenâ lâ tüâhıznâ in nesînâ ev ahta’nâ, rabbenâ ve lâ tahmil aleynâ ısran kemâ hameltehû alellezîne min kablinâ, rabbenâ ve lâ tühammilnâ mâ lâ tâkate lenâ bih, va‘fü annâ vağfir lenâ verhamnâ, ente mevlânâ fensurnâ ale’l-kavmi’l-kâfirîn'
  ),
  fetih: ayetler(
    48,
    27,
    'Lekad sadekallâhü resûlehü’r-ru’yâ bi’l-hakk, letedhulünne’l-mescide’l-harâme in şâallâhü âminîne muhallikîne ruûseküm ve mukassirîne lâ tehâfûn, fe alime mâ lem ta‘lemû fe ceale min dûni zâlike fethan karîbâ',
    'Hüvellezî ersele resûlehû bi’l-hüdâ ve dîni’l-hakkı li yuzhirahû ale’d-dîni küllih, ve kefâ billâhi şehîdâ',
    'Muhammedün resûlullâh, vellezîne meahû eşiddâü ale’l-küffâri ruhamâü beynehüm, terâhüm rükkean sücceden yebtegûne fadlen minallâhi ve rıdvânâ, sîmâhüm fî vücûhihim min eseri’s-sücûd, zâlike meselühüm fi’t-tevrâti ve meselühüm fi’l-incîli ke zer‘in ahrace şat’ehû fe âzerahû festağleza festevâ alâ sûkıhî yu‘cibü’z-zürrâa li yegîza bihimü’l-küffâr, veadallâhüllezîne âmenû ve amilü’s-sâlihâti minhüm mağfireten ve ecran azîmâ'
  ),
  hasr: ayetler(
    59,
    20,
    'Lâ yestevî ashâbü’n-nâri ve ashâbü’l-cenneti, ashâbü’l-cenneti hümü’l-fâizûn',
    'Lev enzelnâ hâze’l-kur’âne alâ cebelin le raeytehû hâşian mütesaddian min haşyetillâh, ve tilke’l-emsâlü nadribühâ li’n-nâsi leallehüm yetefekkerûn',
    'Hüvallâhüllezî lâ ilâhe illâ hüve, âlimü’l-gaybi ve’ş-şehâdeti, hüve’r-rahmânü’r-rahîm',
    'Hüvallâhüllezî lâ ilâhe illâ hüve’l-melikü’l-kuddûsü’s-selâmü’l-mü’minü’l-müheyminü’l-azîzü’l-cebbârü’l-mütekebbir, sübhânallâhi ammâ yüşrikûn',
    'Hüvallâhü’l-hâliku’l-bâriü’l-musavviru lehü’l-esmâü’l-hüsnâ, yüsebbihu lehû mâ fi’s-semâvâti ve’l-ard, ve hüve’l-azîzü’l-hakîm'
  ),
  nebe: ayetler(
    78,
    31,
    'İnne li’l-müttekîne mefâzâ',
    'Hadâika ve a‘nâbâ',
    'Ve kevâibe etrâbâ',
    'Ve ke’sen dihâkâ',
    'Lâ yesmeûne fîhâ lağven ve lâ kizzâbâ',
    'Cezâen min rabbike atâen hisâbâ',
    'Rabbi’s-semâvâti ve’l-ardı ve mâ beynehüme’r-rahmân, lâ yemlikûne minhü hıtâbâ',
    'Yevme yekûmü’r-rûhu ve’l-melâiketü saffen lâ yetekellemûne illâ men ezine lehü’r-rahmânü ve kâle savâbâ',
    'Zâlike’l-yevmü’l-hakk, femen şâettehaze ilâ rabbihî meâbâ',
    'İnnâ enzernâküm azâben karîben yevme yenzurü’l-mer’ü mâ kaddemet yedâhü ve yekûlü’l-kâfirü yâ leytenî küntü türâbâ'
  ),
  // sûreler (Fâtiha'nın besmelesi 1:1 âyetidir, kıyamda ayrı satır olarak okunur)
  fatiha: sure(
    1,
    'Bismillâhi’r-rahmâni’r-rahîm',
    'Elhamdü lillâhi rabbi’l-âlemîn',
    'Er-rahmâni’r-rahîm',
    'Mâliki yevmi’d-dîn',
    'İyyâke na‘büdü ve iyyâke nesteîn',
    'İhdine’s-sırâta’l-müstekîm',
    'Sırâtallezîne en‘amte aleyhim gayri’l-mağdûbi aleyhim ve le’d-dâllîn'
  ),
  asr: sure(103, 'Ve’l-asr', 'İnne’l-insâne lefî husr', 'İllellezîne âmenû ve amilü’s-sâlihâti ve tevâsav bi’l-hakkı ve tevâsav bi’s-sabr'),
  fil: sure(105, 'E lem tera keyfe feale rabbüke bi ashâbi’l-fîl', 'E lem yec‘al keydehüm fî tadlîl', 'Ve ersele aleyhim tayran ebâbîl', 'Termîhim bi hicâratin min siccîl', 'Fe cealehüm ke asfin me’kûl'),
  kureys: sure(106, 'Li îlâfi kureyş', 'Îlâfihim rihlete’ş-şitâi ve’s-sayf', 'Felya‘büdû rabbe hâze’l-beyt', 'Ellezî et‘amehüm min cû‘in ve âmenehüm min havf'),
  maun: sure(107, 'E raeytellezî yükezzibü bi’d-dîn', 'Fe zâlikellezî yedü‘‘u’l-yetîm', 'Ve lâ yehuddu alâ taâmi’l-miskîn', 'Fe veylün lil-musallîn', 'Ellezîne hüm an salâtihim sâhûn', 'Ellezîne hüm yürâûn', 'Ve yemneûne’l-mâûn'),
  kevser: sure(108, 'İnnâ a‘taynâke’l-kevser', 'Fe salli li rabbike venhar', 'İnne şânieke hüve’l-ebter'),
  kafirun: sure(109, 'Kul yâ eyyühe’l-kâfirûn', 'Lâ a‘büdü mâ ta‘büdûn', 'Ve lâ entüm âbidûne mâ a‘büd', 'Ve lâ ene âbidün mâ abedtüm', 'Ve lâ entüm âbidûne mâ a‘büd', 'Leküm dînüküm ve liye dîn'),
  nasr: sure(110, 'İzâ câe nasrullâhi ve’l-feth', 'Ve raeyte’n-nâse yedhulûne fî dînillâhi efvâcâ', 'Fe sebbih bi hamdi rabbike vestağfirh, innehû kâne tevvâbâ'),
  tebbet: sure(111, 'Tebbet yedâ ebî lehebin ve tebb', 'Mâ ağnâ anhü mâlühû ve mâ keseb', 'Seyaslâ nâran zâte leheb', 'Vemraetühû hammâlete’l-hatab', 'Fî cîdihâ hablün min mesed'),
  ihlas: sure(112, 'Kul hüvallâhü ehad', 'Allâhü’s-samed', 'Lem yelid ve lem yûled', 'Ve lem yekün lehû küfüven ehad'),
  felak: sure(113, 'Kul eûzü bi rabbi’l-felak', 'Min şerri mâ halak', 'Ve min şerri gâsikın izâ vekab', 'Ve min şerri’n-neffâsâti fi’l-ukad', 'Ve min şerri hâsidin izâ hased'),
  nas: sure(114, 'Kul eûzü bi rabbi’n-nâs', 'Meliki’n-nâs', 'İlâhi’n-nâs', 'Min şerri’l-vesvâsi’l-hannâs', 'Ellezî yüvesvisü fî sudûri’n-nâs', 'Mine’l-cinneti ve’n-nâs'),
} satisfies Record<string, Satir[]>;

export type OkumaId = keyof typeof OKUMALAR;

/** Zamm-ı sûre olarak seçilebilen kısa sûreler, mushaf sırasıyla. */
export const KISA_SURELER = ['asr', 'fil', 'kureys', 'maun', 'kevser', 'kafirun', 'nasr', 'tebbet', 'ihlas', 'felak', 'nas'] as const satisfies readonly OkumaId[];
export type SureId = (typeof KISA_SURELER)[number];
export const SURE_NO: Readonly<Record<SureId | 'fatiha', number>> = { fatiha: 1, asr: 103, fil: 105, kureys: 106, maun: 107, kevser: 108, kafirun: 109, nasr: 110, tebbet: 111, ihlas: 112, felak: 113, nas: 114 };

/** Okunanların başlığı: [Türkçe, Arapça]. Öbür dillerde ad Arapçadan o dilin yazısıyla üretilir (`okunusSec`). */
export const OKUMA_ADLARI: Partial<Record<OkumaId, readonly [tr: string, ar: string]>> = {
  subhaneke: ['Sübhâneke', 'سُبْحَانَكَ'],
  euzuBesmele: ['Eûzü besmele', 'اَلتَّعَوُّذُ وَالْبَسْمَلَةُ'],
  tahiyyat: ['Ettehiyyâtü', 'اَلتَّحِيَّاتُ'],
  salli: ['Allâhümme salli', 'اَللَّهُمَّ صَلِّ'],
  barik: ['Allâhümme bârik', 'اَللَّهُمَّ بَارِكْ'],
  rabbenaAtina: ['Rabbenâ duaları', 'رَبَّنَا'],
  kunut1: ['Birinci kunut duası', 'اَلْقُنُوتُ'],
  kunut2: ['İkinci kunut duası', 'اَلْقُنُوتُ'],
  entesselam: ['Allâhümme ente’s-selâm', 'اَللَّهُمَّ أَنْتَ السَّلَامُ'],
  salavat: ['Salavat', 'اَلصَّلَوَاتُ'],
  tesbihGiris: ['Tesbih duası', 'اَلتَّسْبِيحُ'],
  ayetelKursi: ['Âyetü’l-kürsî', 'آيَةُ الْكُرْسِيِّ'],
  subhanallah: ['Sübhânallâh', 'سُبْحَانَ اللَّهِ'],
  elhamdulillah: ['Elhamdülillâh', 'اَلْحَمْدُ لِلَّهِ'],
  allahuekber: ['Allâhü ekber', 'اَللَّهُ أَكْبَرُ'],
  tehlil: ['Tehlil', 'اَلتَّهْلِيلُ'],
  tesrik: ['Teşrik tekbiri', 'تَكْبِيرُ التَّشْرِيقِ'],
  istigfar: ['İstiğfar', 'أَسْتَغْفِرُ اللَّهَ'],
  munciye: ['Salât-ı Münciye', 'اَلصَّلَاةُ الْمُنْجِيَةُ'],
  tehlilUzun: ['Tehlil', 'اَلتَّهْلِيلُ'],
  ecirna: ['Allâhümme ecirnâ', 'اَللَّهُمَّ أَجِرْنَا'],
  tevhid: ['Kelime-i tevhid', 'كَلِمَةُ التَّوْحِيدِ'],
  melik: ['Kelime-i tevhid', 'كَلِمَةُ التَّوْحِيدِ'],
  salavatAyeti: ['Salavatlar', 'اَلصَّلَوَاتُ'],
  tercuman: ['Tercümân-ı İsm-i A‘zam', 'تَرْجُمَانُ الْإِسْمِ الْأَعْظَمِ'],
  ismiazam: ['İsm-i A‘zam', 'اَلْإِسْمُ الْأَعْظَمُ'],
  amenerresulu: ['Âmenerresûlü', 'آمَنَ الرَّسُولُ'],
  fetih: ['Fetih', 'اَلْفَتْحُ'],
  hasr: ['Haşr', 'اَلْحَشْرُ'],
  nebe: ['Nebe', 'اَلنَّبَأُ'],
  tesbihNamazi: ['Tesbih', 'اَلتَّسْبِيحُ'],
  fatiha: ['Fâtiha', 'اَلْفَاتِحَةُ'],
  asr: ['Asr', 'اَلْعَصْرُ'],
  fil: ['Fil', 'اَلْفِيلُ'],
  kureys: ['Kureyş', 'قُرَيْشٌ'],
  maun: ['Mâûn', 'اَلْمَاعُونُ'],
  kevser: ['Kevser', 'اَلْكَوْثَرُ'],
  kafirun: ['Kâfirûn', 'اَلْكَافِرُونَ'],
  nasr: ['Nasr', 'اَلنَّصْرُ'],
  tebbet: ['Tebbet', 'اَلْمَسَدُ'],
  ihlas: ['İhlâs', 'اَلْإِخْلَاصُ'],
  felak: ['Felak', 'اَلْفَلَقُ'],
  nas: ['Nâs', 'اَلنَّاسُ'],
};
/** Anlamı sözlükteki (`rehber.sayfa.anlam`) ortak cümlelerden kurulan okumalar. */
export const ANLAM_PARCALARI: Partial<Record<OkumaId, readonly string[]>> = {
  subhaneke: ['subhaneke', 'ilahGayruk'],
  subhanekeCenaze: ['subhaneke', 'sena', 'ilahGayruk'],
  rabbenaAtina: ['rabbenaAtina', 'rahmetinle'],
  cenazeErkek: ['cenaze', 'cenazeSon', 'rahmetinle'],
  cenazeKadin: ['cenaze', 'cenazeSon', 'rahmetinle'],
  cenazeOglan: ['cenaze', 'cenazeCocuk'],
  cenazeKiz: ['cenaze', 'cenazeCocuk'],
  tesbihNamazi: ['subhanallah', 'elhamdulillah', 'ilahYok', 'tekbir'],
  tesrik: ['tekbir', 'tekbir', 'ilahYok', 'tekbir', 'tekbir', 'elhamdulillah'],
  tesbihGiris: ['subhanallah', 'elhamdulillah', 'ilahYok', 'tekbir', 'kuvvet'],
  allahuekber: ['tekbir'],
  tehlil: ['ilahYok', 'tehlil'],
  munciye: ['salavat', 'munciye'],
  tehlilUzun: ['ilahYok', 'tehlil', 'dirilten'],
  tevhid: ['ilahYok'],
  salavatSifa: ['salavat', 'salavatSifa'],
  salavatSon: ['salavatSon', 'elhamdulillah'],
  escar: ['escar', 'sehadet'],
  tercuman: ['tercuman', 'cennet', 'elhamdulillah'],
  ismiazamDua: ['ismiazamDua', 'rahmetinle', 'elhamdulillah'],
};

/** Duaların ses dosyaları: aynı Arapça satır bir kere kaydedilir. Kur'an satırlarının adı âyetidir ("112:1"); âyetten gelen dualar da hafız kaydından çalar (`kayitAdresi.ts`). */
export const satirSesi: (s: Satir) => string = (() => {
  const adlar = new Map<string, string>([[OKUMALAR.besmele[0].ar, '1:1'], [OKUMALAR.rabbenaAtina[0].ar, '2:201'], [OKUMALAR.falem[0].ar, '47:19'], [OKUMALAR.gufraneke[0].ar, '2:285+']]);
  for (const [id, satirlar] of Object.entries(OKUMALAR as Record<string, readonly Satir[]>)) satirlar.forEach((s, k) => s.ar && !adlar.has(s.ar) && adlar.set(s.ar, `${id}-${k + 1}`));
  return (s) => s.ayet ?? adlar.get(s.ar ?? '') ?? '';
})();

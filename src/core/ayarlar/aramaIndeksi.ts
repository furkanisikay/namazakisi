/**
 * Ayarlar aramasının tarayacağı sabit indeks.
 *
 * BİLİNÇLİ OLARAK SINIRLIDIR: her ayar burada YOKTUR, yalnız kullanıcının
 * en çok arayacağı satırlar — (a) görev bazlı sayfalar (çapasız, yalnız ilgili
 * sayfaya götürür) ve (b) alt-ayar çapaları (`capalar.ts`, `CapaId`). Sade tasarım
 * (Dalga 3): çapalar taşınan ayarın YENİ evini gösterir (ör. özel gün →
 * Hatırlatmalar, vakit sayacı → Saat ve widget). Bu listeyi "kapsamlı" sanıp genişletmeden önce
 * task-3-brief.md'yi oku. Titreşim ve Ses efektleri toggle'ları KASITLI
 * OLARAK indekslenmez — ikisi de `AyarlarAna`'da yaşar ve "dokununca nereye
 * gider?" sorusunun arama sonucu olarak anlamlı bir cevabı yok.
 *
 * Görünen metinler (başlık, grup, anahtar kelimeler) sözlükte (`ayarlar.arama`,
 * `ayarlar.aramaGruplari`); kayıtlar onları GETTER ile etkin dilden okur. Türkçe dışı
 * dilde Türkçe başlık ve anahtar kelimeler de aranır (yurt dışındaki Türkçe konuşan,
 * İngilizce arayüzde "ezan" yazabilsin). `id`, `sayfa`, `capa` kimliktir.
 *
 * `sayfa` alanı yalnız TİP olarak `AyarlarEkranAdi`'a bağlıdır (`import
 * type` — runtime bağ kurmaz); `src/core/` saf kalır (AGENTS.md).
 */
import type { AyarlarEkranAdi } from '../../navigation/ayarlarEkranlari';
import type { CapaId } from './capalar';
import { aktifDil, metin, sozluk } from '../dil/aktifDil';
import type { Sozluk } from '../dil/sozluk/tr';
import { bayramTesrikBasligi } from '../ozelGun/gununKartlari';
import { dilSeciciGorunur } from '../dil/diller';
import { SONRADAN_ARANANLAR, tesbihatArananlar, type RehberHedefi } from '../rehber/namazRehberi';

export interface AyarIndeksKaydi {
  id: string;
  baslik: string;
  anahtarKelimeler: readonly string[];
  sayfa: AyarlarEkranAdi;
  /** Sonuçta bağlam olarak gösterilir (ör. "Bildirimler" grubu/sayfası). */
  grup: string;
  capa?: CapaId;
  /** Rehberin doğrudan açılacağı namaz ya da konu. */
  hedef?: RehberHedefi;
}

/** Rehberin içinden doğrudan aranan namaz ve konular; metinleri rehberin kendi sözlüğünden. */
const REHBER_NAMAZLARI = ['tesbihat', 'tesrik', 'sehiv', 'tilavet', 'cuma', 'teravih', 'bayram', 'cenaze'] as const;
const REHBER_KONULARI = ['kilinis', 'yanilma'] as const;
type RehberId = `rehber-${(typeof REHBER_NAMAZLARI)[number] | (typeof REHBER_KONULARI)[number]}`;

type AramaId = keyof Sozluk['ayarlar']['arama'] | 'sayfa-namaz-rehberi' | 'sayfa-rekat' | 'bayram-tesrik' | 'sabah-alarmi' | 'ekran-koruyucu' | 'hizli-ayarlar' | 'sayfa-hutbe' | RehberId;
type GrupId = keyof Sozluk['ayarlar']['aramaGruplari'];

interface KayitTanimi {
  id: AramaId;
  sayfa: AyarlarEkranAdi;
  grup: GrupId;
  capa?: CapaId;
  hedef?: RehberHedefi;
}

/** Sözlükte anahtar kelimeler virgülle ayrılmış tek dizedir. */
const bol = (dize: string): string[] => dize.split(',').map((k) => k.trim()).filter(Boolean);

/** Başlığı kendi sözlüğünde duran satırlar arama sözlüğünde yinelenmez. */
function aramaMetni(s: Sozluk, id: AramaId): { baslik: string; kelimeler: string } {
  if (id === 'sayfa-namaz-rehberi') return s.rehber;
  if (id === 'sayfa-rekat') return { baslik: s.rekat.baslik, kelimeler: [s.rekat.say, s.rekat.ozet].join() };
  if (id === 'sayfa-hutbe') return { baslik: s.hutbe.baslik, kelimeler: 'diyanet' };
  if (id === 'bayram-tesrik') return { baslik: bayramTesrikBasligi(s), kelimeler: s.ozelGun.tesrik };
  if (id === 'sabah-alarmi') return { baslik: s.hatirlatma.sabahAlarmi.baslik, kelimeler: s.hatirlatma.sabahAlarmi.uyari };
  if (id === 'ekran-koruyucu') return { baslik: s.saat.sayfa.ekranKoruyucu, kelimeler: '' };
  if (id === 'hizli-ayarlar') return { baslik: s.saat.sayfa.hizliAyarlar, kelimeler: s.vakit.eylem.kildim };
  if (!id.startsWith('rehber-')) return s.ayarlar.arama[id as keyof Sozluk['ayarlar']['arama']];
  const { namaz, not, secim, yanilma, tesbihatTur } = s.rehber.sayfa;
  if (id === 'rehber-kilinis') return { baslik: secim.sonradan, kelimeler: `${secim.nasil}, ${secim.uyan}, ${secim.kacinci}, ${secim.rukuNot}, ${SONRADAN_ARANANLAR}` };
  if (id === 'rehber-yanilma') return { baslik: yanilma.baslik, kelimeler: Object.values(yanilma.soru).join() };
  const ad = id.slice('rehber-'.length) as (typeof REHBER_NAMAZLARI)[number];
  return { baslik: namaz[ad], kelimeler: ad === 'tesbihat' ? `${not[ad]}, ${tesbihatArananlar(namaz[ad], tesbihatTur)}` : not[ad] };
}

/** Etkin dilin anahtar kelimeleri; Türkçe dışında Türkçe başlık + kelimeler de eklenir. */
function anahtarKelimeler(id: AramaId): readonly string[] {
  const etkin = bol(aramaMetni(metin(), id).kelimeler);
  if (aktifDil() === 'tr') return etkin;
  const tr = aramaMetni(sozluk('tr'), id);
  return [...etkin, tr.baslik, ...bol(tr.kelimeler)];
}

function kayit(t: KayitTanimi): AyarIndeksKaydi {
  const sabit = { id: t.id, sayfa: t.sayfa, ...(t.capa && { capa: t.capa }), ...(t.hedef && { hedef: t.hedef }) };
  return Object.defineProperties(sabit, {
    baslik: { get: () => aramaMetni(metin(), t.id).baslik, enumerable: true },
    grup: { get: () => (t.hedef ? metin().rehber.baslik : metin().ayarlar.aramaGruplari[t.grup]), enumerable: true },
    anahtarKelimeler: { get: () => anahtarKelimeler(t.id), enumerable: true },
  }) as AyarIndeksKaydi;
}

const TANIMLAR: KayitTanimi[] = [
  // ── Sayfalar (çapasız) — sade tasarım (Dalga 3) görev bazlı düzen ──────────
  { id: 'sayfa-hatirlatmalar', sayfa: 'Hatirlatmalar', grup: 'namaz' },
  { id: 'sayfa-muhafiz', sayfa: 'MuhafizAyarlari', grup: 'hatirlatmalar' },
  { id: 'sayfa-namazda-sessiz', sayfa: 'CamideyimAyarlari', grup: 'namaz' },
  { id: 'sayfa-namaz-vakitleri', sayfa: 'NamazVakitleriAyarlari', grup: 'namaz' },
  { id: 'sayfa-konum', sayfa: 'KonumAyarlari', grup: 'namazVakitleri' },
  { id: 'sayfa-takvim', sayfa: 'TakvimAyarlari', grup: 'namazVakitleri' },
  { id: 'sayfa-hesap-yontemi', sayfa: 'HesapYontemiAyarlari', grup: 'namazVakitleri' },
  { id: 'sayfa-seferilik', sayfa: 'SeferilikAyarlari', grup: 'namazVakitleri' },
  { id: 'sayfa-seri', sayfa: 'SeriHedefAyarlari', grup: 'namaz' },
  { id: 'sayfa-namaz-rehberi', sayfa: 'NamazRehberi', grup: 'namaz' },
  { id: 'sayfa-rekat', sayfa: 'RekatAyarlari', grup: 'namaz' },
  ...REHBER_NAMAZLARI.map((namaz) => ({ id: `rehber-${namaz}`, sayfa: 'NamazRehberi', grup: 'namaz', hedef: { namaz } }) as const),
  ...REHBER_KONULARI.map((konu) => ({ id: `rehber-${konu}`, sayfa: 'NamazRehberi', grup: 'namaz', hedef: { konu } }) as const),
  { id: 'sayfa-ramazan', sayfa: 'OrucAyarlari', grup: 'hatirlatmalar' },
  { id: 'sayfa-nafile', sayfa: 'NafileAyarlari', grup: 'hatirlatmalar' },
  { id: 'sayfa-gorunum', sayfa: 'GorünumAyarlari', grup: 'ekranCihazlar' }, // dil-haric: kimlik (rota adı)
  // Dil sayfası yalnız seçicide birden çok dil varken (Ayarlar satırıyla aynı kapı).
  ...(dilSeciciGorunur() ? [{ id: 'sayfa-dil', sayfa: 'DilAyarlari', grup: 'ekranCihazlar' } as const] : []),
  { id: 'sayfa-saat-widget', sayfa: 'SaatVeWidgetAyarlari', grup: 'ekranCihazlar' },
  { id: 'sayfa-gunun-ayeti', sayfa: 'GununAyeti', grup: 'ekranCihazlar' },
  { id: 'sayfa-gunun-ayeti-ayar', sayfa: 'GununAyeti', grup: 'ekranCihazlar' },
  { id: 'sayfa-cihazlarim', sayfa: 'Cihazlarim', grup: 'ekranCihazlar' },
  { id: 'sayfa-cihaz-ekle', sayfa: 'CihazEkle', grup: 'ekranCihazlar' },
  { id: 'sayfa-televizyon', sayfa: 'TelevizyonAyarlari', grup: 'ekranCihazlar' },
  { id: 'sayfa-yedekleme', sayfa: 'YedeklemeAktarim', grup: 'hesap' },
  { id: 'sayfa-yardim', sayfa: 'Yardim', grup: 'hesap' },
  { id: 'sayfa-tani', sayfa: 'TaniGeriBildirim', grup: 'yardim' },
  { id: 'sayfa-nelerYeni', sayfa: 'NelerYeni', grup: 'yardim' },
  { id: 'sayfa-hakkinda', sayfa: 'Hakkinda', grup: 'yardim' },

  // ── Alt-ayar çapaları — çapa→sayfa eşleşmesi kaynak koddan doğrulandı ──────
  { id: 'konumModu', sayfa: 'KonumAyarlari', grup: 'konum', capa: 'konumModu' },
  { id: 'akilliTakip', sayfa: 'KonumAyarlari', grup: 'konum', capa: 'akilliTakip' },
  { id: 'tema', sayfa: 'GorünumAyarlari', grup: 'gorunum', capa: 'tema' }, // dil-haric: kimlik (rota adı)
  { id: 'palet', sayfa: 'GorünumAyarlari', grup: 'gorunum', capa: 'palet' }, // dil-haric: kimlik (rota adı)
  { id: 'sadeGorunum', sayfa: 'GorünumAyarlari', grup: 'gorunum', capa: 'sadeGorunum' }, // dil-haric: kimlik (rota adı)
  { id: 'vakitBildirimleri', sayfa: 'VakitGirinceAyarlari', grup: 'hatirlatmalar', capa: 'vakitBildirimleri' },
  { id: 'bayram-tesrik', sayfa: 'Hatirlatmalar', grup: 'hatirlatmalar' },
  { id: 'sabah-alarmi', sayfa: 'Hatirlatmalar', grup: 'hatirlatmalar' },
  { id: 'cumaHatirlatmasi', sayfa: 'CumaHatirlatmaAyarlari', grup: 'hatirlatmalar', capa: 'cumaHatirlatmasi' },
  { id: 'sayfa-hutbe', sayfa: 'CumaHutbesi', grup: 'namaz' },
  { id: 'orucSahur', sayfa: 'OrucAyarlari', grup: 'hatirlatmalar', capa: 'orucSahur' },
  { id: 'yatisHatirlatmasi', sayfa: 'YatisHatirlatmaAyarlari', grup: 'hatirlatmalar', capa: 'yatisHatirlatmasi' },
  { id: 'camiyeGitHatirlatmasi', sayfa: 'CamiyeGitAyarlari', grup: 'hatirlatmalar', capa: 'camiyeGitHatirlatmasi' },
  { id: 'takvimCakismaUyarisi', sayfa: 'TakvimCakismaAyarlari', grup: 'hatirlatmalar', capa: 'takvimCakismaUyarisi' },
  { id: 'vakitSayaci', sayfa: 'SaatVeWidgetAyarlari', grup: 'saatWidget', capa: 'vakitSayaci' },
  { id: 'hizli-ayarlar', sayfa: 'SaatVeWidgetAyarlari', grup: 'saatWidget' },
  { id: 'ekran-koruyucu', sayfa: 'SaatVeWidgetAyarlari', grup: 'saatWidget' },
  // DİKKAT: ad "seri"yi çağrıştırır ama kontrol Hatırlatmalar'dadır (Dalga 3).
  { id: 'gunSonuBildirimi', sayfa: 'GunSonuAyarlari', grup: 'hatirlatmalar', capa: 'gunSonuBildirimi' },
  { id: 'tamGunEsigi', sayfa: 'SeriHedefAyarlari', grup: 'seriHedefi', capa: 'tamGunEsigi' },
  { id: 'ozelGunModu', sayfa: 'OzelGunAyarlari', grup: 'hatirlatmalar', capa: 'ozelGunModu' },
  { id: 'iftarSayaci', sayfa: 'OrucAyarlari', grup: 'ramazan', capa: 'iftarSayaci' },
  { id: 'sahurSayaci', sayfa: 'OrucAyarlari', grup: 'ramazan', capa: 'sahurSayaci' },
  { id: 'takvimSenkron', sayfa: 'TakvimAyarlari', grup: 'namazVakitleri', capa: 'takvimSenkron' },
  { id: 'muhafizAnaSwitch', sayfa: 'Hatirlatmalar', grup: 'hatirlatmalar', capa: 'muhafizAnaSwitch' },
  { id: 'muhafizYogunluk', sayfa: 'Hatirlatmalar', grup: 'hatirlatmalar', capa: 'muhafizYogunluk' },
  { id: 'disaAktar', sayfa: 'YedeklemeAktarim', grup: 'yedek', capa: 'disaAktar' },
  { id: 'iceAktar', sayfa: 'YedeklemeAktarim', grup: 'yedek', capa: 'iceAktar' },
];

/** Satırı yalnız Android'de çizilen kayıtlar; iPhone aramasında çıkmaz. */
export const YALNIZ_ANDROID: ReadonlySet<string> = new Set<AramaId>(['sabah-alarmi', 'ekran-koruyucu', 'hizli-ayarlar']);

export const AYAR_INDEKSI: AyarIndeksKaydi[] = TANIMLAR.map(kayit);

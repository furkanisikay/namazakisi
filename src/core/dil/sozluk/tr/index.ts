/**
 * KAYNAK sözlük. Yeni metin önce buraya eklenir; `Sozluk` tipi buradan türediği için
 * diğer dillerde aynı anahtar yoksa `tsc` hata verir.
 */
import type { Genislet } from '../../tipler';
import { ortak } from './ortak';
import { kurulum } from './kurulum';
import { hatirlatma } from './hatirlatma';
import { samimiyet } from './samimiyet';
import { vakit } from './vakit';
import { tarih } from './tarih';
import { sure } from './sure';
import { anaEkran } from './anaEkran';
import { hesap } from './hesap';
import { seferilik } from './seferilik';
import { kaza } from './kaza';
import { seri } from './seri';
import { sade } from './sade';
import { muhafiz } from './muhafiz';
import { icerik } from './icerik';
import { otomasyon } from './otomasyon';
import { bildirim } from './bildirim';
import { nafile } from './nafile';
import { sayac } from './sayac';
import { nowBar } from './nowBar';
import { ilerleme } from './ilerleme';
import { muhafizAyar } from './muhafizAyar';
import { takvim } from './takvim';
import { ayarlar } from './ayarlar';
import { konum } from './konum';
import { genel } from './genel';
import { cami } from './cami';
import { yedekleme } from './yedekleme';
import { cihaz } from './cihaz';
import { kible } from './kible';
import { saat } from './saat';
import { anons } from './anons';
import { dilAyar } from './dilAyar';
import { gununAyeti } from './gununAyeti';
import { hutbe } from './hutbe';
import { yon } from './yon';
import { rakam } from './rakam';
import { oruc } from './oruc';
import { rehber } from './rehber';
import { anlar } from './anlar';
import { koc } from './koc';
import { ozelGun } from './ozelGun';
import { rekat } from './rekat';

export const tr = { ortak, vakit, tarih, sure, anaEkran, hesap, seferilik, kaza, seri, sade, muhafiz, icerik, otomasyon, bildirim, nafile, sayac, nowBar, ilerleme, muhafizAyar, takvim, ayarlar, konum, genel, cami, yedekleme, cihaz, kible, saat, anons, dilAyar, gununAyeti, hutbe, yon, rakam, kurulum, hatirlatma, samimiyet, oruc, rehber, anlar, koc, ozelGun, rekat } as const;
export type Sozluk = Genislet<typeof tr>;

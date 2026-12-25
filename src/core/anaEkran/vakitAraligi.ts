/**
 * Ana ekrandaki vakit kartının "giriş - çıkış" metni.
 *
 * Çıkış, servisin verdiği gerçek çıkış anıdır: günlük listede güneş satırı olmadığı için
 * "listede bir sonraki namaz" sabahın çıkışını öğle girişi gösteriyordu (sabah güneş doğunca çıkar).
 * Tek istisna güneş ile öğle arası: kart o sırada girmemiş öğleyi gösterir, aralık öğle - ikindidir.
 */
export const saatMetni = (d: Date): string =>
  `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;

export function vakitAraligiMetni(girdi: {
  /** Servisin şu anki vakti; 'gunes' iken kart öğleyi gösterir. */
  vakit: string;
  /** Kartta gösterilen namazın giriş saati ("05:42"). */
  girisSaati: string;
  /** Listede karttaki namazdan sonraki namazın giriş saati; yoksa undefined. */
  sonrakiGirisSaati?: string;
  /** Servisin şu anki vakit için verdiği çıkış anı. */
  cikis: Date;
}): string {
  const bitis = girdi.vakit === 'gunes' && girdi.sonrakiGirisSaati ? girdi.sonrakiGirisSaati : saatMetni(girdi.cikis);
  return `${girdi.girisSaati} - ${bitis}`;
}

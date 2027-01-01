/** Tarayıcıda `expo-sharing` yerine geçer: paylaşım menüsü yerine dosya bilgisayara iner. */
import { icerigiAl } from './dosyalar';

export const isAvailableAsync = async () => true;

export async function shareAsync(uri: string, secenek: { mimeType?: string } = {}) {
  const tur = secenek.mimeType ?? 'application/octet-stream';
  const adres = URL.createObjectURL(new Blob([await (await icerigiAl(uri)).blob()], { type: tur }));
  const bag = document.createElement('a');
  bag.href = adres;
  bag.download = uri.startsWith('sayfa:') ? (uri.split('/').pop() as string) : `namaz-akisi.${tur.split('/')[1]}`;
  bag.click();
  setTimeout(() => URL.revokeObjectURL(adres), 60_000);
}

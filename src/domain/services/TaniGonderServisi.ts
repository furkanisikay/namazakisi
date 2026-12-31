/**
 * "Bize yazın" mektubunu kişinin KENDİ e-posta uygulamasına (yoksa paylaşım sayfasına) verir.
 * Uygulama hiçbir şeyi kendisi göndermez; gönder düğmesine kişi basar.
 */
import { Share } from 'react-native';
import * as MailComposer from 'expo-mail-composer';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { UYGULAMA } from '../../core/constants/UygulamaSabitleri';
import { mektupGovdesi, mektupKonusu, type Mektup } from '../../core/tani/mektup';
import { Logger } from '../../core/utils/Logger';

export type GonderimSonucu = 'acildi' | 'iptal' | 'postaYok';

async function kayitDosyasi(icerik: string): Promise<string> {
  const dosya = new File(Paths.cache, 'namaz-akisi-kayit.txt');
  try { dosya.create(); } catch { /* zaten varsa yoksay */ }
  // SDK 58: File.write() Promise döner — eki yazılmadan e-postaya bağlama.
  await dosya.write(icerik);
  return dosya.uri;
}

export async function mektubuGonder(mektup: Mektup, kayit: string | null): Promise<GonderimSonucu> {
  try {
    if (!(await MailComposer.isAvailableAsync())) return 'postaYok';
    const sonuc = await MailComposer.composeAsync({
      recipients: [UYGULAMA.DESTEK_EPOSTA],
      subject: mektupKonusu(mektup),
      body: mektupGovdesi(mektup),
      attachments: kayit ? [await kayitDosyasi(kayit)] : [],
    });
    // Android gönder/iptal'i bildirmez, sonuç neredeyse her zaman 'undetermined'dır; bu yüzden
    // ekran "gitti" demez, "yola çıktıysa" der. Yalnız 'cancelled' iptaldir.
    return sonuc.status === 'cancelled' ? 'iptal' : 'acildi';
  } catch (error) {
    Logger.error('TaniGonderServisi', 'E-posta acilamadi', error);
    return 'postaYok';
  }
}

/** E-posta uygulaması yoksa: mektup + adres (kayıt varsa aynı dosyada) paylaşım sayfasına verilir. */
export async function mektubuPaylas(mektup: Mektup, kayit: string | null): Promise<void> {
  const metin = `${UYGULAMA.DESTEK_EPOSTA}\n${mektupKonusu(mektup)}\n\n${mektupGovdesi(mektup)}`;
  try {
    if (kayit && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(await kayitDosyasi(`${metin}\n\n${kayit}`), { mimeType: 'text/plain', dialogTitle: mektupKonusu(mektup) });
      return;
    }
    await Share.share({ message: metin, title: mektupKonusu(mektup) });
  } catch (error) {
    Logger.error('TaniGonderServisi', 'Mektup paylasilamadi', error);
  }
}

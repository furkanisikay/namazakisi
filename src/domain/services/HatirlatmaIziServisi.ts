/**
 * Hatırlatmanın bildirim merkezinde ne kadar durduğunun örneklenmesi (koç verisi; kurallar
 * `core/kildim/kildimIzi.ts`). Örnek üç anda alınır: 15 dk'lık arka plan görevi, uygulamanın
 * öne gelişi ve vaktin işaretlenmesi. Sistem "bildirim kaydırıldı" olayını her cihazda vermez.
 */
import * as Notifications from 'expo-notifications';
import { hatirlatmaIziYaz } from '../../data/local/LocalKildimIziServisi';

export const hatirlatmaIziniYaz = (duranlar: readonly Notifications.Notification[]): Promise<void> =>
    hatirlatmaIziYaz(duranlar.map((b) => ({ id: b.request.identifier, date: b.date })));

export const hatirlatmaIziniOrnekle = async (): Promise<void> =>
    hatirlatmaIziniYaz(await Notifications.getPresentedNotificationsAsync());

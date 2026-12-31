/** "Bize yazın" mektubu (saf): konu, gövde ve herkese açık GitHub sayfasının adresi. */
import { UYGULAMA } from '../constants/UygulamaSabitleri';

export type MektupTuru = 'istek' | 'sorun';
export type SorunKonusu = 'bildirim' | 'vakit' | 'takildi' | 'kapandi';
export const SORUN_KONULARI: readonly SorunKonusu[] = ['bildirim', 'vakit', 'takildi', 'kapandi'];

export interface Mektup {
  /** E-posta konusu: "İsteğim var" ya da seçilen sorun. */
  baslik: string;
  selam: string;
  yazi: string;
  /** Zarfta duran satırlar (sürüm, telefon, şehir); çıkarılan parça burada yoktur. */
  ekler: string[];
}

export function mektupKonusu(m: Mektup): string {
  return `${UYGULAMA.ADI}: ${m.baslik}`;
}

export function mektupGovdesi(m: Mektup): string {
  return [m.selam, m.yazi.trim() || m.baslik, m.ekler.join('\n')].filter(Boolean).join('\n\n');
}

/** Herkese açık sayfa: yalnız kişinin yazdığı ve sürüm. Telefon, şehir ve teknik kayıt KONMAZ. */
export function githubAdresi(m: Mektup, surumSatiri: string): string {
  const govde = [m.yazi.trim(), surumSatiri].filter(Boolean).join('\n\n').slice(0, 1500);
  return `https://github.com/${UYGULAMA.GITHUB_REPO}/issues/new?title=${encodeURIComponent(m.baslik)}&body=${encodeURIComponent(govde)}`;
}

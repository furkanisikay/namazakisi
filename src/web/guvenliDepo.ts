/**
 * `expo-secure-store`un tarayıcı karşılığı: değerler, betiğin dışarı çıkaramadığı (extractable: false) bir
 * AES-GCM anahtarıyla şifrelenip IndexedDB'de durur. Aynı sitenin betiği yine okuyabilir, tarayıcıda daha güçlüsü yok.
 */
const istek = <T,>(i: IDBRequest<T>) =>
  new Promise<T>((coz, reddet) => {
    i.onsuccess = () => coz(i.result);
    i.onerror = () => reddet(i.error);
  });

let acik: Promise<IDBDatabase> | null = null;
const tablo = async (kip: IDBTransactionMode) => {
  acik ??= (() => {
    const i = indexedDB.open('guvenli-depo', 1);
    i.onupgradeneeded = () => i.result.createObjectStore('kayit');
    return istek(i);
  })();
  acik.catch(() => (acik = null));
  return (await acik).transaction('kayit', kip).objectStore('kayit');
};

const ANAHTAR = '__anahtar';
const anahtarAl = async (): Promise<CryptoKey> => {
  const kayitli = await istek<CryptoKey | undefined>((await tablo('readonly')).get(ANAHTAR));
  if (kayitli) return kayitli;
  const yeni = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  // `add`: iki sekme aynı anda üretirse ilk yazan kalır, ikincisi onu okur.
  await istek((await tablo('readwrite')).add(yeni, ANAHTAR)).catch(() => undefined);
  return istek<CryptoKey>((await tablo('readonly')).get(ANAHTAR));
};

export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 1;

export async function getItemAsync(ad: string): Promise<string | null> {
  const k = await istek<{ iv: BufferSource; veri: BufferSource } | undefined>((await tablo('readonly')).get(ad));
  if (!k) return null;
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: k.iv }, await anahtarAl(), k.veri));
}

export async function setItemAsync(ad: string, deger: string): Promise<void> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const veri = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await anahtarAl(), new TextEncoder().encode(deger));
  await istek((await tablo('readwrite')).put({ iv, veri }, ad));
}

export async function deleteItemAsync(ad: string): Promise<void> {
  await istek((await tablo('readwrite')).delete(ad));
}

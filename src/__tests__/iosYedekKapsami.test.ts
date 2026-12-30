import uygulama from '../../app.json';

/** Anahtar yoksa AsyncStorage klasörü iPhone yedeğinden dışlanır ve telefon değişince bütün kayıtlar kaybolur. */
it("namaz kayıtları iPhone'un kendi yedeğine girer", () => {
  expect(uygulama.expo.ios.infoPlist.RCTAsyncStorageExcludeFromBackup).toBe(false);
});

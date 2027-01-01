/**
 * `modules/expo-icloud-esitleme` kopru mock'u (issue #288).
 *
 * Varsayilan: modul YOK → iCloud saglayicisi "yapilandirilmamis" sayilir ve hicbir
 * ekran testi onu gostermez. iCloud yolunu olcen test fonksiyonlari `require(...)` ile
 * alip kurar (AGENTS.md: moduleNameMapper mock'una `jest.requireMock` ile DEGIL).
 */
const icloudModuluVarMi = jest.fn().mockReturnValue(false);
const icloudHesapVarMi = jest.fn().mockResolvedValue(false);
const icloudOku = jest.fn().mockResolvedValue(null);
const icloudYaz = jest.fn().mockResolvedValue(true);
// Gercek PBKDF2: turetme sozlesmesi testte de olculsun.
const icloudAnahtarTuret = jest.fn(async (p, t, tur) =>
  require('crypto').pbkdf2Sync(Buffer.from(p, 'base64'), Buffer.from(t, 'base64'), tur, 32, 'sha256').toString('base64'));
const icloudSil = jest.fn().mockResolvedValue(true);

module.exports = {
  icloudModuluVarMi,
  icloudHesapVarMi,
  icloudOku,
  icloudYaz,
  icloudSil,
  icloudAnahtarTuret,
};

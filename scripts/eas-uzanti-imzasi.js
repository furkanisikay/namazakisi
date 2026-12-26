#!/usr/bin/env node
/**
 * Yeni bir iOS uzantisinin imza kaydini Apple ID girisi OLMADAN kurar (yalniz CI).
 *
 * `eas build --non-interactive` yeni paket kimliginde duser: profili ASC API anahtariyla kendisi
 * uretebilir ama dagitim sertifikasini yalniz etkilesimli kipte baglar. Bu betik uygulamanin KENDI
 * sertifikasini yeni kimlige baglar, gerekiyorsa App ID'yi acar. Kayit varsa hicbir sey yapmaz.
 *
 *   node scripts/eas-uzanti-imzasi.js durum|ac [bildirim]
 *
 * Ortam: EXPO_TOKEN, EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID, EXPO_APPLE_TEAM_ID,
 * EXPO_APPLE_TEAM_TYPE. `eas` komutu PATH'te olmali: eas-cli'nin ic modulleri kullanilir
 * (20.1.0 ile yazildi, 28.5.0'da da ayni; ic yol degisirse betik acik hatayla durur).
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const [islem = 'durum', ek = 'bildirim'] = process.argv.slice(2);
if (!['durum', 'ac'].includes(islem)) throw new Error(`Bilinmeyen islem: ${islem}`);

const cli = path.resolve(path.dirname(fs.realpathSync(execFileSync('which', ['eas'], { encoding: 'utf8' }).trim())), '..', 'build');
const al = (yol) => require(path.join(cli, yol));
const { createGraphqlClient } = al('commandUtils/context/contextUtils/createGraphqlClient');
const { getOwnerAccountForProjectIdAsync } = al('project/projectUtils');
const { CredentialsContext } = al('credentials/context');
const { getBuildCredentialsAsync } = al('credentials/ios/actions/BuildCredentialsUtils');
const { SetUpProvisioningProfile } = al('credentials/ios/actions/SetUpProvisioningProfile');

(async () => {
  const { expo } = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'));
  const graphqlClient = createGraphqlClient({ accessToken: process.env.EXPO_TOKEN, sessionSecret: null });
  const account = await getOwnerAccountForProjectIdAsync(graphqlClient, expo.extra.eas.projectId);
  const ctx = new CredentialsContext({ projectDir: path.join(__dirname, '..'), graphqlClient, user: null, nonInteractive: true });
  const ana = { account, projectName: expo.slug, bundleIdentifier: expo.ios.bundleIdentifier };
  const app = { ...ana, bundleIdentifier: `${ana.bundleIdentifier}.${ek}` };

  const sertifika = (await getBuildCredentialsAsync(ctx, ana, 'APP_STORE'))?.distributionCertificate;
  if (!sertifika) throw new Error('Uygulamanin dagitim sertifikasi EAS kaydinda yok');
  const mevcut = await getBuildCredentialsAsync(ctx, app, 'APP_STORE');
  console.log(`Sertifika: var (${sertifika.validityNotAfter} tarihine kadar)`);
  console.log(`${app.bundleIdentifier}: ${mevcut?.provisioningProfile ? 'imza kaydi VAR' : 'imza kaydi YOK'}`);
  if (mevcut?.provisioningProfile || islem === 'durum') return;

  await ctx.appStore.ensureAuthenticatedAsync();
  // Yetenek verilmez: esitleme yalniz yeni kimlige bile dokunmaz (iCloud dersi, docs/ajan/ios.md).
  await ctx.appStore.ensureBundleIdExistsAsync({ accountName: account.name, projectName: ana.projectName, bundleIdentifier: app.bundleIdentifier });
  const hedef = { targetName: app.bundleIdentifier, bundleIdentifier: app.bundleIdentifier, entitlements: {} };
  await new SetUpProvisioningProfile(app, hedef, 'APP_STORE').createAndAssignProfileAsync(ctx, sertifika);
  console.log(`${app.bundleIdentifier}: imza kaydi KURULDU`);
})().catch((e) => {
  console.error(`HATA: ${e.message}`);
  process.exit(1);
});

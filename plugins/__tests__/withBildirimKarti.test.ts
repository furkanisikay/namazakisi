import fs from 'fs';
import path from 'path';

import { BILDIRIM_SABITLERI } from '../../src/core/constants/UygulamaSabitleri';
import { MUHASEBE_KATEGORILERI } from '../../src/core/yatis/yatisPlani';
import { BILDIRIM_RESIMLERI } from '../../src/data/bildirimResimleri';

const eklenti = require('../withBildirimKarti');
const { easUzantisiniBildir } = require('../withNamazWidget');

const SAHNELER = path.join(__dirname, '../../targets/bildirim/sahneler');

describe('withBildirimKarti', () => {
  it('varsayılan kapalı; ortam değişkeni ezer; kapalıyken yapılandırmaya dokunmaz', () => {
    expect(eklenti.etkinMi(undefined, {})).toBe(false);
    expect(eklenti.etkinMi({ etkin: true }, {})).toBe(true);
    expect(eklenti.etkinMi({ etkin: false }, { NAMAZ_IOS_BILDIRIM: '1' })).toBe(true);
    expect(eklenti.etkinMi({ etkin: true }, { NAMAZ_IOS_BILDIRIM: '0' })).toBe(false);
    const config = { ios: { bundleIdentifier: 'com.ornek' } };
    expect(eklenti(config, { etkin: false })).toEqual({ ios: { bundleIdentifier: 'com.ornek' } });
  });

  it('uygulamanın bütün bildirim kategorileri kartın listesindedir (eksik kategori düz görünür)', () => {
    expect(eklenti.KATEGORILER).toEqual(expect.arrayContaining([
      ...Object.values(BILDIRIM_SABITLERI.KATEGORI),
      ...Object.values(MUHASEBE_KATEGORILERI),
      BILDIRIM_SABITLERI.KANALLAR.VAKIT_BILDIRIM,
    ]));
    for (const k of eklenti.KATEGORILER) expect(eklenti.infoPlistIcerigi('1.0', '1')).toContain(`<string>${k}</string>`);
  });

  it('her bildirim resminin kart sahnesi vardır', () => {
    const sahneler = fs.readdirSync(SAHNELER).map((ad) => ad.replace('.webp', '')).sort();
    expect(sahneler).toEqual(Object.keys(BILDIRIM_RESIMLERI).sort());
  });

  it('uzantı UserNotificationsUI ile açıkça bağlanır (yoksa açılır açılmaz çöker)', () => {
    expect(eklenti.EK_AYARLAR.OTHER_LDFLAGS).toContain('-framework UserNotificationsUI');
  });

  it('EAS bildirimi widget uzantısını ezmez', () => {
    const config: any = {};
    easUzantisiniBildir(config, 'com.ornek.widget');
    easUzantisiniBildir(config, 'com.ornek.bildirim', eklenti.HEDEF_ADI, {});
    expect(config.extra.eas.build.experimental.ios.appExtensions.map((u: any) => u.targetName)).toEqual(['NamazWidget', 'NamazBildirim']);
  });
});

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const { SIMGELER, simgeleriYaz } = require('../withSeriSimgeleri');

test('her simge kataloğa yazılır ve adı Swift kararıyla aynıdır', () => {
  const katalog = fs.mkdtempSync(path.join(os.tmpdir(), 'simge-'));
  simgeleriYaz(katalog);
  const swift = fs.readFileSync(path.join(__dirname, '../../modules/expo-siri-kisayollari/ios/WidgetKarari.swift'), 'utf8');
  for (const [ad, dosya] of Object.entries(SIMGELER as Record<string, string>)) {
    const dizin = path.join(katalog, `${ad}.appiconset`);
    expect(JSON.parse(fs.readFileSync(path.join(dizin, 'Contents.json'), 'utf8')).images[0].filename).toBe(dosya);
    expect(fs.existsSync(path.join(dizin, dosya))).toBe(true);
    expect(swift).toContain(`return "${ad}"`);
  }
  fs.rmSync(katalog, { recursive: true });
});

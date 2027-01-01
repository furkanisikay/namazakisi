// Sanal arac denemesinin widget yuku (`WidgetVeriDeposu` okur): ogle surer, cikisina 41 dk var.
const simdi = Number(process.argv[2]) * 1000;
const DK = 60_000;
const GUN = 1440 * DK;
const ikindi = simdi + 41 * DK;
const fark = { imsak: -525, gunes: -434, ogle: -141, ikindi: 0, aksam: 141, yatsi: 227 };
const gunu = (ms) => new Date(ms).toISOString().slice(0, 10);
const vakitler = [-1, 0, 1, 2].flatMap((g) =>
  Object.entries(fark).map(([vakit, dk]) => ({ vakit, ms: ikindi + dk * DK + g * GUN, tarih: gunu(simdi + g * GUN) })),
);
const kacis = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
console.log(`<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
<string name="widget_data">${kacis(JSON.stringify({ surum: 2, vakitler }))}</string>
<string name="widget_kilinan">${kacis(JSON.stringify({ [gunu(simdi)]: ['imsak'] }))}</string>
</map>`);

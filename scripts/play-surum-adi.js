/**
 * Play kanalindaki surum adi ("0.42.0", "0.42.0 +TV 123", "0.42.0 (saat)") istenen surum mu?
 * Parca eslesmesi yetmez: "0.23.2", "0.23.20" icinde de gecer.
 */
const surumAdiEslesir = (ad, surum) => ((ad || '').match(/\d+\.\d+\.\d+/) || [])[0] === surum;

module.exports = { surumAdiEslesir };

/**
 * Android yazıyı görünümün kutusunda keser: Arapça son satırın altındaki hareke (kesra) kutunun dışına taşar.
 * Pay kutuyu aşağı uzatır, eksi boşluk yerleşimi yerinde tutar.
 */
export const harekePayi = (punto: number) => ({ paddingBottom: punto * 0.4, marginBottom: -punto * 0.4 });

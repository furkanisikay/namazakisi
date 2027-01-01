/** Tarayıcıda karşılığı olmayan çizim paketlerinin (Lottie, yerel harita) yerine geçer: her adı boş bileşendir. */
import * as React from 'react';

const Bos = React.forwardRef<unknown, { children?: React.ReactNode }>(({ children }, ref) => {
  React.useImperativeHandle(ref, () => ({ play() {}, reset() {}, pause() {} }));
  return <>{children}</>;
});
Bos.displayName = 'Bos';

module.exports = new Proxy({ __esModule: true, default: Bos } as Record<string, unknown>, {
  get: (t, ad: string) => t[ad] ?? Bos,
});

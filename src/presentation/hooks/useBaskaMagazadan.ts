import { useEffect, useState } from 'react';

import { PlayStoreModulu } from '../../domain/services/PlayStoreGuncellemeModulu';

/** Uygulama Google Play dışındaki bir mağazadan mı kuruldu (Huawei, Samsung…)? */
export function useBaskaMagazadan(): boolean {
  const [baska, setBaska] = useState(false);
  useEffect(() => {
    let acik = true;
    PlayStoreModulu.kurulumKaynagiGetir()
      .then((kaynak) => {
        if (acik && kaynak === 'baska_magaza') setBaska(true);
      })
      .catch(() => undefined);
    return () => {
      acik = false;
    };
  }, []);
  return baska;
}

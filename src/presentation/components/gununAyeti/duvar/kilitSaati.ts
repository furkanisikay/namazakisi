import { Platform } from 'react-native';
import { saatiUstte } from '../../../../core/icerik/duvarAnlari';

/** Bu telefonun kilit ekranı saati üstte mi (native `Build.BRAND` ile aynı kaynak)? */
export const telefonSaatiUstte = (): boolean => saatiUstte((Platform.constants as { Brand?: string } | undefined)?.Brand ?? '');

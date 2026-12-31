/**
 * Hikâye görseli (1080 × 1920): paylaşma sayfası ve "Günün ayeti" ekranının paylaşma paneli aynı
 * çizimi kullanır. Yazı ve logo hikâyenin güvenli alanındadır (`HIKAYE_BANDI`): üstte profil satırı,
 * altta yanıt kutusu görselin üstüne biner.
 */
import * as React from 'react';
import { Image, PixelRatio, Text, View } from 'react-native';
import { duvarRenkleri } from '../../../core/icerik/duvarCizimi';
import { useMetin } from '../../hooks/useMetin';
import { DuvarOnizleme, type DuvarOnizlemeProps } from './duvar/DuvarOnizleme';

export const HIKAYE_ORANI = 16 / 9;
/** Paylaşılan görselin dp genişliği: cihazın yoğunluğunda 1080 piksel. */
export const hikayeTamGenisligi = (): number => 1080 / PixelRatio.get();
/**
 * Yazının güvenli aralığı (yükseklik kesri): üst %14 profil satırı, alt %20 yanıt kutusu. Logo aralığın dışında,
 * güvenli alanın içindedir: düz zemin, gök ve fotoğrafta altta, sahnede üstte (altta camiyi, mihrabı kapatırdı).
 */
const HIKAYE_BANDI = [[0.14, 0.735]] as const;
const SAHNE_BANDI = [[0.195, 0.735]] as const;
const LOGO_MERKEZI = 0.775;
const SAHNE_LOGO_MERKEZI = 0.16;
/** Gök, düz zemin ve fotoğrafta yazının istenen merkezi; sahnede yazı konunun üstüne kendisi oturur. */
export const HIKAYE_YAZI_MERKEZI = 0.44;
/** Güneşin ve hilalin kendi konumları yazıya değerse buraya, yazının üstüne çizilir (küçük karede görünen görselde de olsun). */
const CISIM_YERI = [0.76, 0.17] as const;

type Props = Pick<DuvarOnizlemeProps, 'genislik' | 'ayar' | 'ayet' | 'foto' | 'yaziTipleri' | 'kimlik' | 'an' | 'onYerlesim'> & { logo: boolean };

/** Küçük marka satırı; fotoğrafın üstünde koyu zeminli. */
const Logo: React.FC<{ genislik: number; merkez: number; renk: string; zeminli: boolean }> = ({ genislik, merkez, renk, zeminli }) => {
  const marka = useMetin().ortak.marka;
  const b = genislik / 412;
  return (
    <View testID="ayet-paylas-logo" style={{ position: 'absolute', left: 0, right: 0, top: genislik * HIKAYE_ORANI * merkez - 20 * b, height: 40 * b, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 36 * b, borderRadius: 18 * b, paddingLeft: 7 * b, paddingRight: 13 * b, backgroundColor: zeminli ? 'rgba(0,0,0,0.42)' : 'transparent' }}>
        <Image source={require('../../../../assets/logo-kucuk.webp')} fadeDuration={0} style={{ width: 24 * b, height: 24 * b, borderRadius: 6 * b }} />
        <Text allowFontScaling={false} style={{ marginLeft: 7 * b, fontSize: 14 * b, fontWeight: '600', color: renk }}>
          {marka}
        </Text>
      </View>
    </View>
  );
};

export const HikayeGorseli: React.FC<Props> = ({ genislik, ayar, foto, an, logo, ...kalan }) => {
  const fotolu = !an && ayar.zemin === 'foto' && !!foto;
  return (
    <DuvarOnizleme
      {...kalan}
      genislik={genislik}
      yukseklik={genislik * HIKAYE_ORANI}
      ayar={ayar}
      foto={foto}
      an={an}
      ekran="ana"
      platform="android"
      bantlar={an && logo ? SAHNE_BANDI : HIKAYE_BANDI}
      cisimYeri={CISIM_YERI}
    >
      {logo ? <Logo genislik={genislik} merkez={an ? SAHNE_LOGO_MERKEZI : LOGO_MERKEZI} renk={an || fotolu ? '#FFFFFF' : duvarRenkleri(ayar).metin} zeminli={fotolu} /> : null}
    </DuvarOnizleme>
  );
};

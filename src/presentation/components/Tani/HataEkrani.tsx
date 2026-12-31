/**
 * Bir ekran çizilemeyince yerine gelen sayfa. Önce yeniden denetir; aynı hata hemen dönerse
 * "Bize yazın" öne geçer. Hata metni ekranda durmaz, teknik kayda yazılır.
 */
import * as React from 'react';
import { ScrollView, Text } from 'react-native';
import { useRenkler } from '../../../core/theme';
import { useMetin } from '../../hooks/useMetin';
import { Dugme } from './Dugme';
import { KapiResmi } from './Resimler';

export const HataEkrani: React.FC<{ yine: boolean; onTekrar: () => void; onBizeYazin: () => void }> = ({ yine, onTekrar, onBizeYazin }) => {
    const renkler = useRenkler();
    const { hataEkrani: m, ekranlar } = useMetin().genel;
    const tekrar = <Dugme key="tekrar" etiket={m.tekrarDene} ikon="redo" ikincil={yine} onPress={onTekrar} />;
    const yaz = <Dugme key="yaz" etiket={ekranlar.TaniGeriBildirim} ikon="envelope" ikincil={!yine} onPress={onBizeYazin} />;
    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: renkler.arkaplan }}
            contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, width: '100%', maxWidth: 480, alignSelf: 'center' }}
        >
            <KapiResmi />
            <Text className="text-xl font-bold text-center mt-6" style={{ color: renkler.metin }} accessibilityRole="header">
                {yine ? m.yineBaslik : m.baslik}
            </Text>
            <Text className="text-base text-center mt-2 mb-4" style={{ color: renkler.metinIkincil }}>
                {yine ? m.yineAciklama : m.aciklama}
            </Text>
            {yine ? [yaz, tekrar] : [tekrar, yaz]}
        </ScrollView>
    );
};

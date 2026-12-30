import * as React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';

/** "Bize yazın" ailesinin geniş düğmesi (dolu ya da kenarlı). */
export const Dugme: React.FC<{
    etiket: string;
    ikon?: string;
    ikincil?: boolean;
    kapali?: boolean;
    onPress: () => void;
}> = ({ etiket, ikon, ikincil = false, kapali = false, onPress }) => {
    const renkler = useRenkler();
    const renk = ikincil ? renkler.metin : renkler.birincilMetin;
    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={kapali}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={etiket}
            accessibilityState={{ disabled: kapali }}
            className="flex-row items-center justify-center rounded-2xl px-4 py-3 mt-2.5 w-full"
            style={{
                minHeight: 52,
                borderWidth: 1,
                borderColor: ikincil ? renkler.sinir : renkler.birincil,
                backgroundColor: ikincil ? renkler.kartArkaplan : renkler.birincil,
            }}
        >
            {ikon ? (
                <FontAwesome5 name={ikon} size={15} color={renk} solid style={{ marginRight: 10 }} />
            ) : null}
            <Text className="text-base font-bold text-center" style={{ color: renk, flexShrink: 1 }}>{etiket}</Text>
        </TouchableOpacity>
    );
};

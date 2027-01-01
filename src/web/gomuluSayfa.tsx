/**
 * Tarayıcıda `@expo/dom-webview`'in yerine geçer: 3B rehberin sayfasını aynı köprüyle (`ReactNativeWebView`)
 * iframe'de açar. Sayfanın güvenlik kuralı betikleri yalnız `file:`'dan alır; burada sitenin kendi adresine çevrilir.
 */
import * as React from 'react';
import { View, type ViewStyle } from 'react-native';

type Ozellikler = {
  source: { uri: string };
  injectedJavaScriptObject?: object;
  onMessage?: (e: { nativeEvent: { data: string } }) => void;
  onContentProcessDidTerminate?: () => void;
  accessibilityLabel?: string;
  testID?: string;
  style?: ViewStyle;
};
type Cerceve = HTMLIFrameElement & { rehberAyari?: string; rehberMesaji?: (veri: string) => void };

const KOPRU =
  '<script>window.ReactNativeWebView={injectedObjectJson:()=>frameElement.rehberAyari,postMessage:(d)=>frameElement.rehberMesaji(d)}</script>';

export const sayfayiUyarla = (html: string, koken: string): string =>
  html.replace(/(<meta http-equiv="Content-Security-Policy"[^>]*>)/, (kural) => kural.replaceAll('file:', koken) + KOPRU);

export const WebView = React.forwardRef<unknown, Ozellikler>((p, ref) => {
  const cerceve = React.useRef<Cerceve>(null);
  const [html, setHtml] = React.useState<string>();
  const { uri } = p.source;

  React.useEffect(() => {
    let iptal = false;
    fetch(uri)
      .then((c) => (c.ok ? c.text() : Promise.reject(Error(String(c.status)))))
      .then((t) => !iptal && setHtml(sayfayiUyarla(t, window.location.origin)))
      .catch(() => undefined); // Ekran "açıldı" gelmezse kendi süresi dolunca hatayı gösterir.
    return () => {
      iptal = true;
    };
  }, [uri]);

  React.useImperativeHandle(ref, () => ({
    injectJavaScript: (kod: string) => {
      const belge = cerceve.current?.contentDocument;
      if (!belge?.head) return;
      const betik = belge.createElement('script');
      betik.textContent = kod;
      belge.head.append(betik);
      betik.remove();
    },
  }));

  return (
    <View style={p.style} testID={p.testID}>
      {html ? (
        <iframe
          ref={(c: Cerceve | null) => {
            cerceve.current = c;
            if (!c) return;
            c.rehberAyari = JSON.stringify(p.injectedJavaScriptObject ?? {});
            c.rehberMesaji = (data) => p.onMessage?.({ nativeEvent: { data } });
          }}
          title={p.accessibilityLabel}
          srcDoc={html}
          style={{ border: 0, width: '100%', height: '100%', flex: 1 }}
        />
      ) : null}
    </View>
  );
});
WebView.displayName = 'GomuluSayfa';

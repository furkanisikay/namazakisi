import AppIntents
#if !NAMAZ_WIDGET_UZANTISI
internal import ExpoSiriKisayollari
#endif

/// "Rekat say": uygulamayi sayma sayfasinda acar ve saymayi baslatir (iPhone kapaliyken/arka
/// planda saydiramaz, uygulama onde kalmalidir). Gezinme JS'tedir (`useSiriEkranIstegi`).
/// Iki hedefte derlenir; `openAppWhenRun` onu uygulama surecinde calistirir.
@available(iOS 16.0, *)
struct RekatSayIntent: AppIntent {
    static let title: LocalizedStringResource = "Rekât say"
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        SiriDeposu.varsayilan.ekranIstegiYaz("rekat", simdiMs: SiriDeposu.simdiMs())
        return .result()
    }
}

/**
 * Error Boundary component for catching render errors
 * Wraps around components to catch and log React render errors
 * with detailed component stack information
 */

import React from 'react';
import { Logger } from '../../../core/utils/Logger';
import { UYGULAMA } from '../../../core/constants/UygulamaSabitleri';
import { bicim, metin } from '../../../core/dil/aktifDil';

/** Yeniden denemeden sonra bu süre içinde dönen hata "yine açılamadı" sayılır. */
const YINE_MS = 10_000;

/** Gezinme de çöktüyse sayfa açılamaz: mektup, kaydıyla doğrudan e-posta uygulamasında açılır. */
async function dogrudanYaz(): Promise<void> {
    // Tembel: sınır açılışta yüklenir, e-posta ve dosya modülleri yalnız burada gerekir.
    const { mektubuGonder, mektubuPaylas } = require('../../../domain/services/TaniGonderServisi') as typeof import('../../../domain/services/TaniGonderServisi');
    const { teknikKayitMetni, telefonSatiri } = require('../../../domain/services/TaniRaporuServisi') as typeof import('../../../domain/services/TaniRaporuServisi');
    const m = metin().genel.tani.sayfa;
    const mektup = { baslik: m.konular.takildi, selam: m.selam, yazi: '', ekler: [bicim(m.surum, { surum: UYGULAMA.VERSIYON }), telefonSatiri()] };
    const kayit = await teknikKayitMetni().catch(() => null);
    if ((await mektubuGonder(mektup, kayit)) === 'postaYok') await mektubuPaylas(mektup, kayit);
}

interface ErrorBoundaryState {
    hasError: boolean;
    yine: boolean;
}

interface ErrorBoundaryProps {
    children: React.ReactNode;
    fallback?: React.ReactNode;
    /** Unique name to identify which boundary caught the error */
    name?: string;
    /** "Bize yazın" sayfasını açar; verilmezse mektup doğrudan e-postada açılır. */
    onBizeYazin?: () => void;
}

/**
 * React Error Boundary for catching and logging render errors.
 * Provides detailed component stack information for debugging.
 */
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false, yine: false };
    private sonDeneme = 0;

    static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
        return { hasError: true };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
        const boundaryName = this.props.name || 'ErrorBoundary';

        // Log full error details with component stack
        Logger.error(boundaryName, `YAKALANDI: ${error.message}`, {
            errorName: error.name,
            errorMessage: error.message,
        });

        // Full JS call stack — 2000 karakter ile sınırlandır (AsyncStorage boyut limitini aşmasın)
        if (error.stack) {
            Logger.error(boundaryName, `JS STACK TRACE:\n${error.stack.slice(0, 2000)}`);
        }

        // Component stack is the most important piece for debugging
        const componentStack = (errorInfo.componentStack ?? '').slice(0, 2000);
        Logger.error(boundaryName, `COMPONENT STACK:\n${componentStack}`);

        this.setState({ yine: Date.now() - this.sonDeneme < YINE_MS });
    }

    private handleRetry = (): void => {
        this.sonDeneme = Date.now();
        this.setState({ hasError: false });
    };

    render(): React.ReactNode {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            // Tembel: çizim ve simge kodu yalnız hata olunca yüklenir.
            const { HataEkrani } = require('../Tani/HataEkrani') as typeof import('../Tani/HataEkrani');
            return (
                <HataEkrani
                    yine={this.state.yine}
                    onTekrar={this.handleRetry}
                    onBizeYazin={this.props.onBizeYazin ?? (() => void dogrudanYaz())}
                />
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;

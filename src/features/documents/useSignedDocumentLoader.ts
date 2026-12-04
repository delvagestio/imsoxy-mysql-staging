import { useCallback, useEffect, useRef, useState } from 'react';
import { simulateFetchSignedPreviewLink } from './mockDocuments';
import type {
  DocumentPreviewLoadState,
  SignedPreviewLink,
  SuratJalanDocument,
} from './types';

export interface UseSignedDocumentLoaderOptions {
  document: SuratJalanDocument | null;
  enabled?: boolean;
  simulateFailure?: boolean;
  simulateSlowNetwork?: boolean;
  slowThresholdMs?: number;
  fetchSignedLink?: (document: SuratJalanDocument) => Promise<SignedPreviewLink>;
}

export interface UseSignedDocumentLoaderResult {
  loadState: DocumentPreviewLoadState;
  signedLink: SignedPreviewLink | null;
  errorMessage: string | null;
  isSlowNetwork: boolean;
  remainingSeconds: number | null;
  reload: () => void;
}

export function formatRemainingTtl(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '';
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  if (mins <= 0) return `${secs}d`;
  return `${mins}m ${String(secs).padStart(2, '0')}d`;
}

export function useSignedDocumentLoader(
  options: UseSignedDocumentLoaderOptions
): UseSignedDocumentLoaderResult {
  const {
    document,
    enabled = true,
    simulateFailure = false,
    simulateSlowNetwork = false,
    slowThresholdMs = 1000,
    fetchSignedLink,
  } = options;

  const [loadState, setLoadState] = useState<DocumentPreviewLoadState>(
    document && enabled ? 'loading' : 'idle'
  );
  const [signedLink, setSignedLink] = useState<SignedPreviewLink | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSlowNetwork, setIsSlowNetwork] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);

  const requestSeqRef = useRef(0);

  const reload = useCallback(() => {
    setReloadCounter((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!document || !enabled) {
      setLoadState('idle');
      setSignedLink(null);
      setErrorMessage(null);
      setIsSlowNetwork(false);
      setRemainingSeconds(null);
      return;
    }

    const requestId = ++requestSeqRef.current;
    let isCancelled = false;

    setLoadState('loading');
    setErrorMessage(null);
    setIsSlowNetwork(false);

    const slowTimer = setTimeout(() => {
      if (!isCancelled && requestSeqRef.current === requestId) {
        setIsSlowNetwork(true);
      }
    }, slowThresholdMs);

    const run = async () => {
      try {
        const link = fetchSignedLink
          ? await fetchSignedLink(document)
          : await simulateFetchSignedPreviewLink(document, {
              delayMs: simulateSlowNetwork ? 1600 : 220,
              shouldFail: simulateFailure,
            });

        if (isCancelled || requestSeqRef.current !== requestId) return;
        clearTimeout(slowTimer);

        const expiresMs = Date.parse(link.expiresAt);
        const secondsLeft = Number.isFinite(expiresMs)
          ? Math.max(0, Math.floor((expiresMs - Date.now()) / 1000))
          : link.ttlSeconds;

        setSignedLink(link);
        setRemainingSeconds(secondsLeft);
        setIsSlowNetwork(false);
        setLoadState(secondsLeft <= 0 ? 'expired' : 'ready');
      } catch (err) {
        if (isCancelled || requestSeqRef.current !== requestId) return;
        clearTimeout(slowTimer);
        setSignedLink(null);
        setRemainingSeconds(null);
        setIsSlowNetwork(false);
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Berkas Surat Jalan gagal dimuat. Periksa koneksi jaringan lalu coba lagi.'
        );
        setLoadState('error');
      }
    };

    void run();

    return () => {
      isCancelled = true;
      clearTimeout(slowTimer);
    };
  }, [
    document,
    enabled,
    simulateFailure,
    simulateSlowNetwork,
    slowThresholdMs,
    fetchSignedLink,
    reloadCounter,
  ]);

  useEffect(() => {
    if (loadState !== 'ready' || !signedLink) return;
    const interval = setInterval(() => {
      const expiresMs = Date.parse(signedLink.expiresAt);
      if (!Number.isFinite(expiresMs)) return;
      const secondsLeft = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
      setRemainingSeconds(secondsLeft);
      if (secondsLeft <= 0) {
        setLoadState('expired');
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [loadState, signedLink]);

  return {
    loadState,
    signedLink,
    errorMessage,
    isSlowNetwork,
    remainingSeconds,
    reload,
  };
}

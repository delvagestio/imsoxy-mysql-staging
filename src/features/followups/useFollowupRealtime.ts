import { useCallback, useEffect, useRef, useState } from 'react';
import type { FollowupCase, FollowupMessage, FollowupTicket, SseMetaPayload } from './types';

interface UseFollowupRealtimeOptions {
  apiBaseUrl?: string;
  authToken?: string;
  initialInboundId?: string;
}

export function useFollowupRealtime({
  apiBaseUrl = '',
  authToken = '',
  initialInboundId = ''
}: UseFollowupRealtimeOptions = {}) {
  const [cases, setCases] = useState<FollowupCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(initialInboundId);
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [tickets, setTickets] = useState<FollowupTicket[]>([]);
  const [messages, setMessages] = useState<FollowupMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [sending, setSending] = useState<boolean>(false);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCaseRef = useRef(selectedCaseId);
  const selectedTicketRef = useRef(selectedTicketId);
  selectedCaseRef.current = selectedCaseId;
  selectedTicketRef.current = selectedTicketId;

  const buildHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    return headers;
  }, [authToken]);

  const fetchCases = useCallback(async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/api/followups`, { headers: buildHeaders(), cache: 'no-store' });
      if (!res.ok) throw new Error(`Gagal memuat daftar follow-up (HTTP ${res.status})`);
      const json = await res.json();
      const rawList: FollowupCase[] = Array.isArray(json?.data) ? json.data : [];
      setCases(rawList);

      if (!selectedCaseRef.current && rawList.length > 0) {
        setSelectedCaseId(rawList[0].inboundId || rawList[0].id);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat follow-up');
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, buildHeaders]);

  const fetchTicketsAndMessages = useCallback(async (inboundId: string, preferredTicketId?: string) => {
    if (!inboundId) {
      setTickets([]);
      setMessages([]);
      return;
    }
    try {
      const [tRes, mRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/followups/${encodeURIComponent(inboundId)}/tickets`, {
          headers: buildHeaders(),
          cache: 'no-store'
        }),
        fetch(`${apiBaseUrl}/api/followups/${encodeURIComponent(inboundId)}/messages`, {
          headers: buildHeaders(),
          cache: 'no-store'
        })
      ]);

      if (tRes.ok) {
        const tJson = await tRes.json();
        const tList: FollowupTicket[] = Array.isArray(tJson?.data) ? tJson.data : [];
        setTickets(tList);
        const targetTicket = preferredTicketId || selectedTicketRef.current;
        const exists = tList.some((t) => t.id === targetTicket);
        if (!exists) {
          setSelectedTicketId(tList[0]?.id || '');
        }
      }

      if (mRes.ok) {
        const mJson = await mRes.json();
        const mList: FollowupMessage[] = Array.isArray(mJson?.data) ? mJson.data : [];
        setMessages(mList);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail tiket');
    }
  }, [apiBaseUrl, buildHeaders]);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  useEffect(() => {
    if (selectedCaseId) {
      fetchTicketsAndMessages(selectedCaseId);
    }
  }, [selectedCaseId, fetchTicketsAndMessages]);

  // Langganan SSE /api/meta/stream untuk pembaruan real-time tiket & chat FU
  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    const streamUrl = `${apiBaseUrl}/api/meta/stream`;
    const es = new EventSource(streamUrl);

    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    const handleMetaEvent = (ev: MessageEvent) => {
      try {
        const payload = JSON.parse(ev.data) as SseMetaPayload;
        const action = String(payload?.lastAction || '');
        if (payload?.fuUpdatedAt || action.startsWith('FU_')) {
          fetchCases();
          if (selectedCaseRef.current) {
            fetchTicketsAndMessages(selectedCaseRef.current, selectedTicketRef.current);
          }
        }
      } catch {
        // Abaikan event non-JSON
      }
    };

    es.onmessage = handleMetaEvent;
    es.addEventListener('meta', handleMetaEvent as EventListener);

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [apiBaseUrl, fetchCases, fetchTicketsAndMessages]);

  const sendMessage = useCallback(async (params: {
    inboundId: string;
    ticketId: string;
    text: string;
    senderName: string;
    senderRole: string;
    attachmentDataUrl?: string | null;
  }) => {
    const trimmed = params.text.trim();
    if (!trimmed && !params.attachmentDataUrl) return false;

    setSending(true);
    setError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/followups/${encodeURIComponent(params.inboundId)}/messages`, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          ticketId: params.ticketId,
          text: trimmed,
          messageText: trimmed,
          senderName: params.senderName,
          senderRole: params.senderRole,
          attachmentDataUrl: params.attachmentDataUrl || null,
          createdAtMs: Date.now()
        })
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.message || `Gagal mengirim pesan (HTTP ${res.status})`);
      }
      await fetchTicketsAndMessages(params.inboundId, params.ticketId);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan');
      return false;
    } finally {
      setSending(false);
    }
  }, [apiBaseUrl, buildHeaders, fetchTicketsAndMessages]);

  return {
    cases,
    selectedCaseId,
    setSelectedCaseId,
    tickets,
    selectedTicketId,
    setSelectedTicketId,
    messages,
    loading,
    sending,
    sseConnected,
    error,
    refresh: () => {
      fetchCases();
      if (selectedCaseId) fetchTicketsAndMessages(selectedCaseId, selectedTicketId);
    },
    sendMessage
  };
}

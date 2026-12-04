import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Lock, MessageSquare, RefreshCw, Send, Wifi, WifiOff } from 'lucide-react';
import { ClosedTicketNoticeBanner } from '../discussion/ClosedTicketNoticeBanner';
import { useFollowupRealtime } from './useFollowupRealtime';

export interface FollowupChatPanelProps {
  apiBaseUrl?: string;
  authToken?: string;
  initialInboundId?: string;
  currentUserName?: string;
  currentUserRole?: string;
}

export const FollowupChatPanel: React.FC<FollowupChatPanelProps> = ({
  apiBaseUrl = '',
  authToken = '',
  initialInboundId = '',
  currentUserName = 'User IMS',
  currentUserRole = 'Admin Inbound'
}) => {
  const {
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
    refresh,
    sendMessage
  } = useFollowupRealtime({ apiBaseUrl, authToken, initialInboundId });

  const [draftText, setDraftText] = useState('');

  const activeCase = useMemo(
    () => cases.find((c) => (c.inboundId || c.id) === selectedCaseId) || null,
    [cases, selectedCaseId]
  );

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || tickets[0] || null,
    [tickets, selectedTicketId]
  );

  const isTicketLocked = useMemo(() => {
    if (!activeTicket) return false;
    const tStatus = String(activeTicket.status || '').toUpperCase();
    const cStatus = String(activeCase?.status || '').toUpperCase();
    return (
      tStatus === 'CLOSED' ||
      tStatus === 'DONE' ||
      cStatus.includes('DONE') ||
      cStatus === 'SELESAI'
    );
  }, [activeTicket, activeCase]);

  const activeMessages = useMemo(() => {
    if (!activeTicket) return [];
    const ticketSpecific = messages.filter((m) => !m.ticketId || m.ticketId === activeTicket.id);
    const base = ticketSpecific.length > 0 ? ticketSpecific : (activeTicket.messages || []);
    return [...base].sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  }, [activeTicket, messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || !activeTicket || isTicketLocked) return;
    const ok = await sendMessage({
      inboundId: selectedCaseId,
      ticketId: activeTicket.id,
      text: draftText,
      senderName: currentUserName,
      senderRole: currentUserRole
    });
    if (ok) setDraftText('');
  };

  return (
    <section
      aria-label="Ruang Diskusi Tiket Follow-Up"
      className="flex flex-col md:flex-row rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden min-h-[520px]"
    >
      {/* Panel Kiri: Daftar Kasus & Tiket */}
      <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/70 flex flex-col">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-4 h-4 text-[#0077d8] shrink-0" />
            <h2 className="text-sm font-bold text-[#1d236e] truncate">Tiket Follow-Up</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                sseConnected
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {sseConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {sseConnected ? 'Live' : 'Polling'}
            </span>
            <button
              type="button"
              onClick={refresh}
              aria-label="Muat ulang tiket"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-2 space-y-2 overflow-y-auto max-h-60 md:max-h-[460px]">
          {loading ? (
            <p className="text-xs text-slate-500 p-3">Memuat daftar tiket follow-up...</p>
          ) : cases.length === 0 ? (
            <p className="text-xs text-slate-500 p-3">Belum ada kasus follow-up aktif.</p>
          ) : (
            cases.map((c) => {
              const cId = c.inboundId || c.id;
              const isSelectedCase = cId === selectedCaseId;
              return (
                <div key={cId} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSelectedCaseId(cId)}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] flex items-center justify-between gap-2 cursor-pointer ${
                      isSelectedCase ? 'bg-[#f0f7ff] text-[#1d236e]' : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{c.namaSupplier || cId}</div>
                      <div className="text-[11px] text-slate-500 truncate">{c.noPolisi || cId}</div>
                    </div>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {(c.submissions || []).length} tiket
                    </span>
                  </button>

                  {isSelectedCase && tickets.length > 0 && (
                    <div className="border-t border-slate-100 bg-slate-50/50 p-1.5 space-y-1">
                      {tickets.map((t) => {
                        const isClosed = String(t.status || '').toUpperCase() === 'CLOSED';
                        const isSelectedTicket = activeTicket?.id === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSelectedTicketId(t.id)}
                            className={`w-full text-left px-2.5 py-2 min-h-[44px] rounded-lg flex items-center justify-between gap-2 cursor-pointer ${
                              isSelectedTicket
                                ? 'bg-[#1d236e] text-white'
                                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{t.ticketCode || t.kategori}</div>
                              <div className={`text-[11px] truncate ${isSelectedTicket ? 'text-sky-200' : 'text-slate-500'}`}>
                                {t.skuKode || t.kategori}
                              </div>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                isClosed
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {isClosed ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                              {isClosed ? 'CLOSED' : 'OPEN'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Panel Kanan: Ruang Diskusi Real-time */}
      <div className="flex-1 flex flex-col min-w-0 bg-white">
        <div className="flex-1 overflow-y-auto max-h-[440px]">
          <header
            data-sticky-ticket-header="true"
            className="sticky top-0 z-10 px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/95 backdrop-blur-xs shadow-2xs"
          >
            {activeTicket ? (
              <div className="min-w-0">
                <h3
                  data-testid="sticky-ticket-title"
                  className="text-sm font-bold font-mono text-[#1d236e] truncate"
                >
                  {activeTicket.ticketCode || activeTicket.id}
                </h3>
                <div className="text-xs text-slate-500 truncate">
                  {activeTicket.kategori}
                  {activeTicket.skuKode ? ` · SKU: ${activeTicket.skuKode}` : ` · ${selectedCaseId}`}
                </div>
              </div>
            ) : (
              <div className="text-sm font-semibold text-slate-500">Pilih tiket untuk melihat diskusi</div>
            )}
          </header>

          {error && (
            <div role="alert" className="mx-4 mt-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div className="p-4 space-y-3">
            {!activeTicket ? (
              <p className="text-xs text-slate-400 text-center py-8">Belum ada tiket dipilih.</p>
            ) : activeMessages.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">Belum ada pesan pada tiket ini. Mulai diskusi di bawah.</p>
            ) : (
              activeMessages.map((msg) => {
                const text = msg.text || msg.messageText || '';
                return (
                  <article key={msg.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-[#1d236e] truncate">{msg.senderName}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 shrink-0">
                          {msg.senderRole}
                        </span>
                      </div>
                      <time className="text-[11px] font-mono text-slate-400 shrink-0">
                        {msg.createdAt || (msg.createdAtMs ? new Date(msg.createdAtMs).toLocaleTimeString('id-ID') : '')}
                      </time>
                    </div>
                    {text && <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">{text}</p>}
                    {msg.attachmentDataUrl && (
                      <img
                        src={msg.attachmentDataUrl}
                        alt="Lampiran diskusi tiket"
                        className="mt-2 max-h-48 rounded-lg border border-slate-200 object-contain"
                      />
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>

        {isTicketLocked && activeTicket && (
          <ClosedTicketNoticeBanner
            status={
              String(activeTicket.status || '').toUpperCase() === 'CLOSED'
                ? 'ticket_closed'
                : 'done_feedback'
            }
            closedAt={activeTicket.waktuSelesai || null}
            closedByName={activeTicket.closedBy || null}
          />
        )}

        <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200 bg-slate-50 flex items-center gap-2">
          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder={
              isTicketLocked
                ? 'Diskusi dikunci (Ticket Closed / Done Feedback)'
                : activeTicket
                  ? 'Tulis pesan tindak lanjut...'
                  : 'Pilih tiket terlebih dahulu...'
            }
            disabled={!activeTicket || isTicketLocked || sending}
            className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white disabled:bg-slate-100 text-sm text-slate-900 focus:outline-none focus:border-[#0077d8]"
          />
          <button
            type="submit"
            disabled={!activeTicket || isTicketLocked || sending || !draftText.trim()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1d236e] hover:bg-[#141952] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isTicketLocked ? <Lock className="w-4 h-4" /> : <Send className="w-4 h-4" />}
            <span>{isTicketLocked ? 'Terkunci' : sending ? 'Mengirim...' : 'Kirim'}</span>
          </button>
        </form>
      </div>
    </section>
  );
};

import React from 'react';
import { ArrowUpRight, MessageSquare } from 'lucide-react';

export interface OpenDiscussionRoomButtonProps {
  ticketNumber: string;
  label?: string;
  variant?: 'primary' | 'subtle';
  isActive?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export const OpenDiscussionRoomButton: React.FC<OpenDiscussionRoomButtonProps> = ({
  ticketNumber,
  label = 'Buka Ruang Diskusi',
  variant = 'primary',
  isActive = false,
  disabled = false,
  onClick,
}) => {
  if (variant === 'subtle') {
    return (
      <button
        type="button"
        data-action="open-discussion-room"
        data-ticket-number={ticketNumber}
        disabled={disabled}
        onClick={onClick}
        aria-label={`${label} untuk tiket ${ticketNumber}`}
        className={`inline-flex items-center gap-1 min-h-[32px] text-[11px] font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077d8]/40 rounded-md px-1 -ml-1 disabled:opacity-40 disabled:cursor-not-allowed ${
          isActive
            ? 'text-[#1d236e] underline underline-offset-2'
            : 'text-[#0077d8] hover:text-[#005fa8]'
        }`}
      >
        <MessageSquare aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
        <ArrowUpRight aria-hidden="true" className="w-3 h-3 shrink-0" />
      </button>
    );
  }

  return (
    <button
      type="button"
      data-action="open-discussion-room"
      data-ticket-number={ticketNumber}
      disabled={disabled}
      onClick={onClick}
      aria-label={`${label} untuk tiket ${ticketNumber}`}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077d8]/40 disabled:opacity-40 disabled:cursor-not-allowed ${
        isActive
          ? 'bg-[#1d236e] text-white hover:bg-[#141952]'
          : 'bg-[#0077d8] text-white hover:bg-[#005fa8]'
      }`}
    >
      <MessageSquare aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
      <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5 shrink-0 opacity-90" />
    </button>
  );
};

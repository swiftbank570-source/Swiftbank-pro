import React from 'react';
import type { VirtualCard } from '../types/banking';
import { SwiftLogo } from './SwiftLogo';

interface VirtualCardVisualProps {
  card: VirtualCard;
  flipped?: boolean;
}

export function VirtualCardVisual({ card, flipped = false }: VirtualCardVisualProps) {
  const levelGradient =
    card.level === 'Platinum'
      ? 'from-slate-900 via-slate-800 to-blue-950 border-slate-700'
      : card.level === 'Gold'
        ? 'from-slate-900 via-amber-950/90 to-slate-900 border-amber-700/50'
        : 'from-blue-900 via-blue-950 to-slate-950 border-blue-700/50';

  return (
    <div className="perspective-1200 w-full max-w-[380px] mx-auto">
      <div
        className={`relative w-full aspect-[1.586/1] preserve-3d transition-transform duration-700 ease-out ${
          flipped ? 'rotate-y-180' : ''
        }`}
      >
        {/* Front Face */}
        <div
          className={`absolute inset-0 backface-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br ${levelGradient} border p-4 sm:p-6 text-white shadow-xl flex flex-col justify-between select-none overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <SwiftLogo size="sm" inverted />
            <div className="text-right shrink-0">
              <p className="text-[10px] sm:text-[11px] font-medium text-blue-200">{card.level}</p>
              <p className="text-[11px] sm:text-xs font-bold tracking-wide">{card.network}</p>
            </div>
          </div>

          <div className="my-auto pt-2 sm:pt-3 min-w-0">
            <div className="w-8 h-6 sm:w-10 sm:h-7 rounded-md bg-gradient-to-br from-amber-200 to-amber-400/80 opacity-90 mb-2 sm:mb-3" />
            <p className="font-mono-num text-sm sm:text-xl font-semibold tracking-[0.08em] sm:tracking-[0.14em] truncate">
              {card.maskedNumber}
            </p>
          </div>

          <div className="flex items-end justify-between gap-3 min-w-0">
            <div className="min-w-0 flex-1">
              <p className="text-[9px] sm:text-[10px] text-slate-300 uppercase tracking-wider">Cardholder</p>
              <p className="text-xs sm:text-sm font-semibold truncate">{card.cardholderName}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[9px] sm:text-[10px] text-slate-300 uppercase tracking-wider">Expires</p>
              <p className="font-mono-num text-xs sm:text-sm font-semibold">{card.expiry}</p>
            </div>
          </div>
        </div>

        {/* Back Face */}
        <div
          className={`absolute inset-0 backface-hidden rotate-y-180 rounded-2xl sm:rounded-3xl bg-gradient-to-br ${levelGradient} border text-white shadow-xl flex flex-col justify-between select-none overflow-hidden py-3.5 sm:py-5`}
        >
          {/* Magnetic Strip */}
          <div className="w-full h-8 sm:h-10 bg-slate-950/95 border-y border-white/10" />

          {/* Signature & Masked Security Info */}
          <div className="px-4 sm:px-6 space-y-2 sm:space-y-3">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="flex-1 min-w-0 h-8 sm:h-9 rounded-lg bg-slate-100/90 text-slate-800 px-3 flex items-center justify-between text-xs italic font-medium gap-2">
                <span className="truncate">{card.cardholderName}</span>
                <span className="text-[10px] text-slate-500 not-italic shrink-0">Signature</span>
              </div>
              <div className="w-14 sm:w-16 h-8 sm:h-9 rounded-lg bg-white/15 border border-white/20 flex flex-col items-center justify-center shrink-0">
                <span className="text-[9px] text-slate-300">SEC</span>
                <span className="font-mono-num text-xs font-bold tracking-widest">•••</span>
              </div>
            </div>

            <p className="text-[10px] sm:text-[11px] text-slate-300 leading-snug">
              Virtual card issued for Swift Bank account holders. Full card credentials and security codes are protected.
            </p>
          </div>

          <div className="px-4 sm:px-6 flex items-center justify-between text-[10px] sm:text-[11px] text-slate-300 gap-2">
            <span className="truncate">{card.network} · {card.currency}</span>
            <span className="capitalize shrink-0">Status: {card.status}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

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
          className={`absolute inset-0 backface-hidden rounded-3xl bg-gradient-to-br ${levelGradient} border p-5 sm:p-6 text-white shadow-xl flex flex-col justify-between select-none overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2">
            <SwiftLogo size="sm" inverted />
            <div className="text-right">
              <p className="text-[11px] font-medium text-blue-200">{card.level}</p>
              <p className="text-xs font-bold tracking-wide">{card.network}</p>
            </div>
          </div>

          <div className="my-auto pt-3">
            <div className="w-10 h-7 rounded-md bg-gradient-to-br from-amber-200 to-amber-400/80 opacity-90 mb-3" />
            <p className="font-mono-num text-lg sm:text-xl font-semibold tracking-[0.14em]">
              {card.maskedNumber}
            </p>
          </div>

          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[10px] text-slate-300 uppercase tracking-wider">Cardholder</p>
              <p className="text-xs sm:text-sm font-semibold truncate">{card.cardholderName}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] text-slate-300 uppercase tracking-wider">Expires</p>
              <p className="font-mono-num text-xs sm:text-sm font-semibold">{card.expiry}</p>
            </div>
          </div>
        </div>

        {/* Back Face */}
        <div
          className={`absolute inset-0 backface-hidden rotate-y-180 rounded-3xl bg-gradient-to-br ${levelGradient} border text-white shadow-xl flex flex-col justify-between select-none overflow-hidden py-5`}
        >
          {/* Magnetic Strip */}
          <div className="w-full h-10 bg-slate-950/95 border-y border-white/10" />

          {/* Signature & Masked Security Info */}
          <div className="px-5 sm:px-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex-1 h-9 rounded-lg bg-slate-100/90 text-slate-800 px-3 flex items-center justify-between text-xs italic font-medium">
                <span className="truncate">{card.cardholderName}</span>
                <span className="text-[10px] text-slate-500 not-italic">Signature</span>
              </div>
              <div className="w-16 h-9 rounded-lg bg-white/15 border border-white/20 flex flex-col items-center justify-center">
                <span className="text-[9px] text-slate-300">SEC</span>
                <span className="font-mono-num text-xs font-bold tracking-widest">•••</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-300 leading-snug">
              Simulated virtual card for Swift Bank demonstration. Full credentials and security codes are protected.
            </p>
          </div>

          <div className="px-5 sm:px-6 flex items-center justify-between text-[11px] text-slate-300">
            <span>{card.network} · {card.currency}</span>
            <span className="capitalize">Status: {card.status}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

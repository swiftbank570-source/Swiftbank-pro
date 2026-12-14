import React from 'react';
import { useSettings } from '../context/SettingsContext';

interface SwiftLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  inverted?: boolean;
}

export function SwiftLogo({
  className = '',
  size = 'md',
  showText = true,
  inverted = false,
}: SwiftLogoProps) {
  const { landing } = useSettings();

  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  }[size];

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  }[size];

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      {landing.logoUrl ? (
        <img
          src={landing.logoUrl}
          alt="Swift Bank"
          referrerPolicy="no-referrer"
          className={`${iconSizes} rounded-xl object-contain bg-white/10 shrink-0`}
        />
      ) : (
        <span
          className={`${iconSizes} rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center shadow-sm shrink-0`}
        >
          <svg
            viewBox="0 0 28 28"
            fill="none"
            className="w-5 h-5 text-white"
            aria-hidden="true"
          >
            <path
              d="M6 17.5L13.5 7.5L14.8 12.2L22 10.5L14.5 20.5L13.2 15.8L6 17.5Z"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
      {showText && (
        <span
          className={`font-display font-bold tracking-tight ${textSizes} ${
            inverted ? 'text-white' : 'text-slate-900 dark:text-white'
          }`}
        >
          Swift Bank
        </span>
      )}
    </span>
  );
}

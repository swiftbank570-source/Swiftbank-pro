import React from 'react';
import { Delete } from 'lucide-react';
import { motion } from 'motion/react';

interface PinPadProps {
  value: string;
  onChange: (next: string) => void;
  title?: string;
  subtitle?: string;
  error?: string;
  disabled?: boolean;
}

export function PinPad({
  value,
  onChange,
  title,
  subtitle,
  error,
  disabled = false,
}: PinPadProps) {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  const handlePress = (digit: string) => {
    if (disabled || value.length >= 4) return;
    onChange(value + digit);
  };

  const handleDelete = () => {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  return (
    <div className="w-full max-w-xs mx-auto select-none">
      {title && (
        <h3 className="text-center font-display text-lg font-semibold text-slate-900 dark:text-white">
          {title}
        </h3>
      )}
      {subtitle && (
        <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
          {subtitle}
        </p>
      )}

      {/* Four animated PIN circles */}
      <div className="flex items-center justify-center gap-4 my-6" aria-label="PIN progress">
        {[0, 1, 2, 3].map((idx) => {
          const filled = idx < value.length;
          return (
            <motion.div
              key={idx}
              animate={{
                scale: filled ? 1.15 : 1,
              }}
              transition={{ duration: 0.15 }}
              className={`w-4 h-4 rounded-full border-2 transition-colors ${
                filled
                  ? 'bg-blue-600 border-blue-600 dark:bg-blue-500 dark:border-blue-500'
                  : 'bg-transparent border-slate-300 dark:border-slate-700'
              }`}
            />
          );
        })}
      </div>

      {error && (
        <p className="text-center text-xs font-medium text-red-600 dark:text-red-400 mb-4">
          {error}
        </p>
      )}

      {/* Modern number keypad */}
      <div className="grid grid-cols-3 gap-3">
        {digits.map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={disabled}
            onClick={() => handlePress(digit)}
            className="h-14 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xl font-semibold font-mono-num text-slate-900 dark:text-white hover:bg-blue-50 dark:hover:bg-slate-800 active:scale-95 transition-all disabled:opacity-50"
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={() => onChange('')}
          className="h-14 rounded-2xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors disabled:opacity-40"
        >
          Clear
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => handlePress('0')}
          className="h-14 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xl font-semibold font-mono-num text-slate-900 dark:text-white hover:bg-blue-50 dark:hover:bg-slate-800 active:scale-95 transition-all disabled:opacity-50"
        >
          0
        </button>

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={handleDelete}
          aria-label="Delete digit"
          className="h-14 rounded-2xl flex items-center justify-center bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 active:scale-95 transition-all disabled:opacity-40"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

import React from 'react';
import { motion } from 'motion/react';
import { SwiftLogo } from './SwiftLogo';

export function LoadingScreen({ label = 'Securing your session...' }: { label?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-100 dark:bg-[#070b14] px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center gap-6"
      >
        <motion.div
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <SwiftLogo size="lg" />
        </motion.div>

        <div className="w-44 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <motion.div
            className="h-full w-1/2 rounded-full bg-gradient-to-r from-blue-500 to-blue-700"
            animate={{ x: ['-100%', '200%'] }}
            transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>

        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tracking-wide">
          {label}
        </p>
      </motion.div>
    </div>
  );
}

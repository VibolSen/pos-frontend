"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-xs ring-1 ring-zinc-950/[0.03] dark:border-zinc-800/80 dark:bg-zinc-900 dark:ring-white/[0.04] ${className}`}
    >
      {children}
    </motion.div>
  );
}

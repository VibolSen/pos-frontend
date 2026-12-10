"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { usePreferences } from "@/components/PreferencesProvider";

type ButtonVariant = "primary" | "secondary" | "danger" | "success" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

function translateNode(node: ReactNode, t: (text: string) => string): ReactNode {
  if (typeof node === "string") {
    return t(node);
  }
  if (Array.isArray(node)) {
    return Children.map(node, (child) => translateNode(child, t));
  }
  if (isValidElement(node)) {
    const el = node as ReactElement<{ children?: ReactNode }>;
    if (el.props && el.props.children !== undefined) {
      return cloneElement(el, undefined, translateNode(el.props.children, t));
    }
  }
  return node;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-emerald-600 text-white shadow-xs hover:bg-emerald-500 dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-500",
  secondary:
    "border border-zinc-200/90 bg-white text-zinc-700 shadow-2xs hover:bg-zinc-50 hover:border-zinc-300 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800",
  danger:
    "border border-red-200 bg-red-50/40 text-red-600 hover:bg-red-100/70 dark:border-red-900/70 dark:bg-red-950/20 dark:text-red-400 dark:hover:bg-red-950/40",
  success: "bg-emerald-600 text-white shadow-xs hover:bg-emerald-500",
  ghost:
    "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "p-1.5 text-xs rounded-lg",
  md: "px-4 py-2 text-sm rounded-xl",
  lg: "px-5 py-3 text-sm rounded-xl",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  title,
  children,
  ...props
}: HTMLMotionProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const { t } = usePreferences();
  const translatedChildren = translateNode(children as ReactNode, t);

  return (
    <motion.button
      type={type}
      title={typeof title === "string" ? t(title) : title}
      whileTap={{ scale: 0.96 }}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {translatedChildren}
    </motion.button>
  );
}

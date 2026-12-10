"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export function GlobalLoadingBar() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const apiCountRef = useRef(0);
  const routeBusyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncState = () => {
    const busy = apiCountRef.current > 0 || routeBusyRef.current;
    if (busy) {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setActive(true);
      setProgress((prev) => (prev < 20 ? 25 : prev));
      if (!timerRef.current) {
        timerRef.current = setInterval(() => {
          setProgress((prev) => {
            if (prev >= 88) return prev;
            return prev + Math.max(2, (90 - prev) * 0.14);
          });
        }, 180);
      }
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setProgress(100);
      hideTimerRef.current = setTimeout(() => {
        setActive(false);
        setProgress(0);
      }, 220);
    }
  };

  useEffect(() => {
    // Route finished changing
    if (routeBusyRef.current) {
      routeBusyRef.current = false;
      syncState();
    }
  }, [pathname]);

  useEffect(() => {
    const onApiLoading = (ev: Event) => {
      const detail = (ev as CustomEvent<{ activeCount: number }>).detail;
      apiCountRef.current = Math.max(0, detail?.activeCount ?? 0);
      syncState();
    };

    const onLinkClick = (ev: MouseEvent) => {
      if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      const anchor = (ev.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("http") || anchor.target === "_blank") return;
      if (href !== window.location.pathname) {
        routeBusyRef.current = true;
        syncState();
      }
    };

    window.addEventListener("pos-api-loading", onApiLoading);
    document.addEventListener("click", onLinkClick, true);
    return () => {
      window.removeEventListener("pos-api-loading", onApiLoading);
      document.removeEventListener("click", onLinkClick, true);
      if (timerRef.current) clearInterval(timerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (!active && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 shadow-[0_0_8px_rgba(16,185,129,0.6)] transition-all duration-200 ease-out"
        style={{ width: `${Math.min(100, progress)}%`, opacity: active || progress < 100 ? 1 : 0 }}
      />
    </div>
  );
}

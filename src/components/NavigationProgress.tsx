"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

function NavigationProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;

  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const lastRouteRef = useRef(routeKey);
  const timersRef = useRef<number[]>([]);

  function clearTimers() {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }

  useEffect(() => {
    function handleDocumentClick(e: MouseEvent) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      const target = anchor.getAttribute("target");
      if (!href || target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }
      if (!href.startsWith("/") || href.startsWith("//")) {
        return;
      }
      if (href === pathname) return;

      clearTimers();
      setVisible(true);
      setProgress(28);
      timersRef.current.push(
        window.setTimeout(() => setProgress(68), 90),
        window.setTimeout(() => setProgress(86), 280),
        window.setTimeout(() => {
          setProgress(100);
          timersRef.current.push(
            window.setTimeout(() => {
              setVisible(false);
              setProgress(0);
            }, 200)
          );
        }, 2500)
      );
    }

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      clearTimers();
    };
  }, [pathname]);

  useEffect(() => {
    if (lastRouteRef.current === routeKey) return;
    lastRouteRef.current = routeKey;
    clearTimers();

    const finishId = window.setTimeout(() => {
      setProgress(100);
      const hideId = window.setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
      timersRef.current.push(hideId);
    }, 30);
    timersRef.current.push(finishId);
  }, [routeKey]);

  if (!visible && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-[#4f46e5] via-[#6366f1] to-[#818cf8] shadow-[0_0_10px_rgba(79,70,229,0.55)] transition-[width,opacity] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          opacity: visible ? 1 : 0,
        }}
      />
    </div>
  );
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <NavigationProgressInner />
    </Suspense>
  );
}

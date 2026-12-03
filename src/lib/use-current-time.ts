"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let currentTime = 0;
let interval: ReturnType<typeof setInterval> | undefined;

function refreshClock() {
  const next = Date.now();
  if (next === currentTime) return;
  currentTime = next;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!interval) {
    refreshClock();
    interval = setInterval(refreshClock, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && interval) {
      clearInterval(interval);
      interval = undefined;
    }
  };
}

function snapshot() { return currentTime; }
function serverSnapshot() { return 0; }

// Coarse client time for enabling/disabling actions in the UI.
// The Go backend remains authoritative for all business deadlines.
export function useCurrentTime(): number {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

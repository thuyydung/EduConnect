import { useEffect, useRef } from 'react';

const SYNC_CHANNEL_NAME = 'educonnect_live_sync';

export function broadcastEduConnectSync(source = 'mutation') {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.postMessage({ source, at: Date.now() });
      channel.close();
    }
    localStorage.setItem('educonnect_last_sync', String(Date.now()));
  } catch {
    // Ignore storage/channel restrictions.
  }
}

export function useAutoRefresh(
  onRefresh: () => void | Promise<void>,
  intervalMs = 5000,
  enabled = true,
) {
  const callbackRef = useRef(onRefresh);
  const inFlightRef = useRef(false);

  useEffect(() => {
    callbackRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled) return;

    const trigger = async () => {
      if (inFlightRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      inFlightRef.current = true;
      try {
        await callbackRef.current();
      } catch {
        // Silent background refresh should not disrupt UI.
      } finally {
        inFlightRef.current = false;
      }
    };

    const timer = window.setInterval(() => {
      void trigger();
    }, intervalMs);

    const handleFocus = () => {
      void trigger();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void trigger();
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'educonnect_last_sync') {
        void trigger();
      }
    };

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.onmessage = () => {
          void trigger();
        };
      } catch {
        channel = null;
      }
    }

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('storage', handleStorage);
      if (channel) channel.close();
    };
  }, [intervalMs, enabled]);
}

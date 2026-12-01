import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import apiClient from '../lib/apiClient';

export const DOOH_PLATFORM_ZONE = 'America/Sao_Paulo';
const ClockContext = createContext<{ now: number | null; localZone: string }>({
  now: null,
  localZone: DOOH_PLATFORM_ZONE,
});

export function DoohClockProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  const [localZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || DOOH_PLATFORM_ZONE);

  useEffect(() => {
    if (!enabled) {
      setNow(null);
      return;
    }
    let sample: { server: number; received: number } | null = null;
    let request: AbortController | null = null;
    function tick() {
      const elapsed = sample ? performance.now() - sample.received : Infinity;
      setNow(sample && elapsed < 120_000 ? sample.server + elapsed : null);
    }
    async function sync() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const sent = performance.now();
      try {
        const { data } = await apiClient.get<{ now?: unknown }>('/dooh/operational-screens/clock', {
          signal: controller.signal, timeout: 8_000,
        });
        const received = performance.now();
        const server = typeof data?.now === 'string' ? Date.parse(data.now) : NaN;
        if (!controller.signal.aborted && Number.isFinite(server)) {
          sample = { server: server + (received - sent) / 2, received };
          tick();
        }
      } catch {
        if (!controller.signal.aborted) tick();
      }
    }
    void sync();
    const second = window.setInterval(tick, 1000);
    const refresh = window.setInterval(sync, 60_000);
    window.addEventListener('focus', sync);
    return () => {
      request?.abort();
      window.clearInterval(second);
      window.clearInterval(refresh);
      window.removeEventListener('focus', sync);
    };
  }, [enabled]);

  return <ClockContext.Provider value={{ now, localZone }}>{children}</ClockContext.Provider>;
}

export function useDoohClock() {
  return useContext(ClockContext);
}

export function DoohClockDisplay() {
  const { now, localZone } = useDoohClock();
  const time = (timeZone: string) => now === null ? '—' : new Intl.DateTimeFormat('pt-BR', {
    timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(now);
  const platformTime = time(DOOH_PLATFORM_ZONE);
  const localTime = time(localZone);
  return <div className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 tabular-nums">
    <p>Hora da plataforma (Brasília) <strong>{platformTime}</strong></p>
    {now === null
      ? <p>Aguardando sincronização</p>
      : localTime !== platformTime && <p>No seu horário <strong>{localTime}</strong></p>}
  </div>;
}

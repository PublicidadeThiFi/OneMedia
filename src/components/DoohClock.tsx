import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import apiClient from '../lib/apiClient';

export const DOOH_PLATFORM_ZONE = 'America/Sao_Paulo';
const ClockContext = createContext<{ now: number | null; localZone: string; syncFailed: boolean; retry: () => void }>({
  now: null,
  localZone: DOOH_PLATFORM_ZONE,
  syncFailed: false,
  retry: () => {},
});

export function DoohClockProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  const [syncFailed, setSyncFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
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
        const { data } = await apiClient.get<{ generatedAt?: unknown }>('/platform-access', {
          signal: controller.signal, timeout: 8_000,
        });
        const received = performance.now();
        const server = typeof data?.generatedAt === 'string' ? Date.parse(data.generatedAt) : NaN;
        if (!Number.isFinite(server)) throw new Error('Invalid server time');
        if (!controller.signal.aborted && Number.isFinite(server)) {
          sample = { server: server + (received - sent) / 2, received };
          tick();
          setSyncFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          tick();
          setSyncFailed(true);
        }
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
  }, [enabled, attempt]);

  return <ClockContext.Provider value={{ now, localZone, syncFailed, retry: () => setAttempt(value => value + 1) }}>{children}</ClockContext.Provider>;
}

export function useDoohClock() {
  return useContext(ClockContext);
}

export function DoohClockDisplay() {
  const { now, localZone, syncFailed, retry } = useDoohClock();
  const time = (timeZone: string) => now === null ? '—' : new Intl.DateTimeFormat('pt-BR', {
    timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(now);
  const platformTime = time(DOOH_PLATFORM_ZONE);
  const localTime = time(localZone);
  return <div className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 tabular-nums">
    <p>Hora da plataforma (Brasília) <strong>{platformTime}</strong></p>
    <p>No seu horário <strong>{localTime}</strong>{now !== null && localTime === platformTime ? ' · igual ao de Brasília' : ''}</p>
    {now === null && (syncFailed
      ? <p>Falha ao sincronizar. <button type="button" className="text-indigo-700 underline" onClick={retry}>Tentar de novo</button></p>
      : <p>Sincronizando com a plataforma…</p>)}
  </div>;
}

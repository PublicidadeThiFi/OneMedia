import { useEffect, useState } from 'react';
import apiClient from './apiClient';
import { getAccessToken } from './authStorage';

/** Cobrança já agendada no cartão. O teste grátis não pede mais cartão (23/12/2026). */
export type TrialCardStatus = 'NOT_REQUIRED' | 'PENDING' | 'BOUND' | 'CANCELED';

export interface TrialCardInfo {
  status: TrialCardStatus;
  chargeDate: string | null;
  amount: string | null;
  planName: string | null;
}

const EVENT = 'onemedia:trial-card';
let cache: TrialCardInfo | null = null;
let inflight: Promise<TrialCardInfo | null> | null = null;

function publish(info: TrialCardInfo | null) {
  cache = info;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

export async function loadTrialCard(): Promise<TrialCardInfo | null> {
  if (cache) return cache;
  if (inflight) return inflight;
  // Sem login ainda: não chama (evita 401 silencioso antes de entrar).
  if (!getAccessToken()) return null;
  inflight = apiClient
    .get<TrialCardInfo>('/billing/trial-card')
    .then((res) => {
      publish(res.data);
      return res.data;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export async function cancelTrialCard(): Promise<TrialCardInfo> {
  const res = await apiClient.post<TrialCardInfo>('/billing/trial-card/cancel', {});
  publish(res.data);
  return res.data;
}

export function useTrialCard() {
  const [info, setInfo] = useState<TrialCardInfo | null>(cache);
  useEffect(() => {
    const onChange = () => setInfo(cache);
    window.addEventListener(EVENT, onChange);
    void loadTrialCard();
    // Login ainda sendo restaurado: tenta de novo por alguns segundos.
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (cache || tries > 10) return window.clearInterval(timer);
      if (getAccessToken()) void loadTrialCard();
    }, 2000);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.clearInterval(timer);
    };
  }, []);
  return { info };
}

export function formatChargeDate(value: string | null): string {
  if (!value) return '';
  const [y, m, d] = value.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatAmount(value: string | null): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '';
}

import { useCallback, useEffect, useState } from 'react';
import apiClient from './apiClient';
import { getAccessToken } from './authStorage';
import { clearAccessState, getAccessState } from './accessControl';

export type TrialCardStatus = 'NOT_REQUIRED' | 'REQUIRED' | 'PENDING' | 'BOUND' | 'CANCELED';

export interface TrialCardInfo {
  status: TrialCardStatus;
  chargeDate: string | null;
  amount: string | null;
  planName: string | null;
  checkoutUrl: string | null;
}

const EVENT = 'onemedia:trial-card';
let cache: TrialCardInfo | null = null;
let inflight: Promise<TrialCardInfo | null> | null = null;

function publish(info: TrialCardInfo | null) {
  cache = info;
  if (info && (info.status === 'BOUND' || info.status === 'CANCELED' || info.status === 'NOT_REQUIRED')) {
    // Conta liberada: limpa o bloqueio guardado por um 402 anterior.
    if (getAccessState().reason === ('TRIAL_CARD_REQUIRED' as any)) clearAccessState();
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

export async function loadTrialCard(force = false): Promise<TrialCardInfo | null> {
  if (cache && !force) return cache;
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

export async function startTrialCard(document?: string): Promise<{ checkoutUrl: string }> {
  const res = await apiClient.post('/billing/trial-card/start', document ? { document } : {});
  await loadTrialCard(true);
  return res.data;
}

export async function confirmTrialCard(): Promise<TrialCardInfo> {
  const res = await apiClient.post<TrialCardInfo>('/billing/trial-card/confirm', {});
  publish(res.data);
  return res.data;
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
  const refresh = useCallback(() => loadTrialCard(true), []);
  return { info, refresh };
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

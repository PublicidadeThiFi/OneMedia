import { useCallback, useEffect, useRef, useState } from 'react';
import { joinDictation } from '../lib/speechText';

// Ditado por voz com o reconhecimento de fala do próprio navegador (Chrome, Edge, Safari).
// Não envia áudio para o nosso servidor e não usa a cota de IA.

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
};

function getRecognitionCtor(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useSpeechDictation(opts: {
  getText: () => string;
  setText: (value: string) => void;
  onError?: (message: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const baseRef = useRef('');
  const finalRef = useRef('');
  const discardRef = useRef(false);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const supported = getRecognitionCtor() != null;

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  /** Para de ouvir sem mexer no texto (usado ao enviar a mensagem). */
  const cancel = useCallback(() => {
    if (!recRef.current) return;
    discardRef.current = true;
    recRef.current.abort();
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      optsRef.current.onError?.('Este navegador não tem ditado por voz. Use o Chrome, Edge ou Safari.');
      return;
    }
    if (recRef.current) return;
    const rec = new Ctor();
    rec.lang = 'pt-BR';
    rec.continuous = true;
    rec.interimResults = true;
    baseRef.current = optsRef.current.getText();
    finalRef.current = '';
    discardRef.current = false;
    rec.onresult = (e: any) => {
      if (discardRef.current) return;
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0]?.transcript ?? '';
        if (r.isFinal) finalRef.current = joinDictation(finalRef.current, text);
        else interim = joinDictation(interim, text);
      }
      optsRef.current.setText(joinDictation(baseRef.current, joinDictation(finalRef.current, interim)));
    };
    rec.onerror = (e: any) => {
      const code = String(e?.error ?? '');
      if (code === 'no-speech' || code === 'aborted') return;
      optsRef.current.onError?.(
        code === 'not-allowed' || code === 'service-not-allowed'
          ? 'Permita o uso do microfone no navegador para ditar.'
          : 'Não foi possível ouvir agora. Tente de novo.',
      );
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      if (discardRef.current) return;
      optsRef.current.setText(joinDictation(baseRef.current, finalRef.current));
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
      setListening(false);
    }
  }, []);

  useEffect(() => () => recRef.current?.abort(), []);

  return { supported, listening, start, stop, cancel, toggle: () => (recRef.current ? stop() : start()) };
}

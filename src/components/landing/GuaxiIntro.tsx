import { useCallback, useEffect, useRef, useState } from 'react';
import './guaxi-intro.css';

/**
 * Abertura animada da Home institucional (~10 s).
 *
 * Roteiro:
 *  1. A logo da OneMedia aparece no centro (ícone + nome).
 *  2. O nome sobe, o ícone vira um "totem" à esquerda e o painel de LED
 *     (desligado) aparece à direita.
 *  3. O Guaxi sai de trás do ícone, anda até o meio, pega o celular e mexe nele.
 *  4. Sai um sinal do celular, o painel liga e mostra o ícone da OneMedia.
 *  5. A abertura some e revela a página.
 *
 * O vídeo do Guaxi tem fundo branco puro e é exibido com mix-blend-mode
 * multiply sobre o palco branco, então não precisa de canal alfa (funciona
 * em Chrome, Safari e Firefox). As fases são sincronizadas com o tempo do
 * próprio vídeo, para o painel ligar no momento em que ele mexe no celular.
 *
 * Mostrada uma vez por sessão do navegador. `?intro=1` força a exibição.
 * Quem prefere movimento reduzido não vê a abertura.
 */

type Phase = 'logo' | 'scene' | 'signal' | 'on' | 'done' | 'closing';

const STORAGE_KEY = 'om_home_intro_seen_v1';
const VIDEO_START_MS = 900; // quando o vídeo começa, depois da logo
const SIGNAL_AT = 5.0; // s do vídeo: começa a mexer no celular
const PANEL_ON_AT = 5.6; // s do vídeo: painel liga
const DONE_AT = 9.4; // s do vídeo: fim da cena
const CLOSE_DELAY_MS = 900; // tempo parado no final antes de sumir
const FADE_MS = 650;

function shouldShowIntro(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('intro') === '1') return true;
    if (params.get('intro') === '0') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    if (window.sessionStorage.getItem(STORAGE_KEY)) return false;
  } catch {
    // sessionStorage bloqueado: mostra mesmo assim
  }
  return true;
}

export function GuaxiIntro() {
  const [visible, setVisible] = useState<boolean>(() => shouldShowIntro());
  const [phase, setPhase] = useState<Phase>('logo');
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const phaseRef = useRef<Phase>('logo');
  const timers = useRef<number[]>([]);

  const go = useCallback((next: Phase) => {
    const order: Phase[] = ['logo', 'scene', 'signal', 'on', 'done', 'closing'];
    if (order.indexOf(next) <= order.indexOf(phaseRef.current)) return;
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const close = useCallback(() => {
    if (phaseRef.current === 'closing') return;
    go('closing');
    try {
      window.sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* ignore */
    }
    later(() => setVisible(false), FADE_MS);
  }, [go, later]);

  // Trava a rolagem da página enquanto a abertura está na tela.
  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  // Esc pula a abertura.
  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, close]);

  // Sem vídeo (autoplay bloqueado, modo economia etc.): segue por tempo,
  // com o Guaxi parado no lugar.
  const fallbackStarted = useRef(false);
  const runWithoutVideo = useCallback(() => {
    if (fallbackStarted.current) return;
    fallbackStarted.current = true;
    setVideoFailed(true);
    later(() => go('signal'), 900);
    later(() => go('on'), 1500);
    later(() => go('done'), 4200);
    later(() => close(), 4200 + CLOSE_DELAY_MS);
  }, [go, later, close]);

  useEffect(() => {
    if (!visible) return;
    const startTimer = window.setTimeout(() => {
      go('scene');
      const video = videoRef.current;
      if (!video) {
        runWithoutVideo();
        return;
      }
      video.muted = true;
      const played = video.play();
      if (played && typeof played.catch === 'function') {
        played.catch(() => runWithoutVideo());
      }
    }, VIDEO_START_MS);
    timers.current.push(startTimer);

    // Rede de segurança: nunca prende o visitante por mais de 14 s.
    later(() => close(), 14000);

    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const onTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const t = video.currentTime;
    if (t >= SIGNAL_AT) go('signal');
    if (t >= PANEL_ON_AT) go('on');
    if (t >= DONE_AT && phaseRef.current !== 'done' && phaseRef.current !== 'closing') {
      go('done');
      later(() => close(), CLOSE_DELAY_MS);
    }
  };

  const onEnded = () => {
    go('on');
    if (phaseRef.current !== 'closing') {
      go('done');
      later(() => close(), CLOSE_DELAY_MS);
    }
  };

  if (!visible) return null;

  return (
    <div
      className={`guaxi-intro guaxi-intro--${phase}`}
      role="dialog"
      aria-modal="true"
      aria-label="Abertura da OneMedia"
    >
      <button type="button" className="guaxi-intro__skip" onClick={close}>
        Pular
      </button>

      <div className="guaxi-intro__stage" aria-hidden="true">
        <div className="guaxi-intro__ground" />

        {/* Painel de LED */}
        <div className="guaxi-intro__billboard">
          <div className="guaxi-intro__screen">
            <div className="guaxi-intro__screen-content">
              <img src="/intro/onemedia-icon.webp" alt="" className="guaxi-intro__screen-icon" />
              <span className="guaxi-intro__screen-text">OneMedia</span>
            </div>
            <div className="guaxi-intro__screen-dots" />
            <div className="guaxi-intro__screen-scan" />
          </div>
          <span className="guaxi-intro__led-status" />
          <div className="guaxi-intro__post guaxi-intro__post--left" />
          <div className="guaxi-intro__post guaxi-intro__post--right" />
        </div>

        {/* Guaxi */}
        {videoFailed ? (
          <img src="/intro/guaxi-parado.webp" alt="" className="guaxi-intro__still" />
        ) : (
          <video
            ref={videoRef}
            className="guaxi-intro__video"
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            onTimeUpdate={onTimeUpdate}
            onEnded={onEnded}
            onError={() => runWithoutVideo()}
          >
            <source src="/intro/guaxi-intro.webm" type="video/webm" />
            <source src="/intro/guaxi-intro.mp4" type="video/mp4" />
          </video>
        )}

        {/* Sinal saindo do celular */}
        <div className="guaxi-intro__signal">
          <span />
          <span />
          <span />
        </div>

        {/* Totem do ícone (o Guaxi sai de trás dele) */}
        <div className="guaxi-intro__tile" />
        <img src="/intro/onemedia-icon.webp" alt="" className="guaxi-intro__icon" />
        <img src="/intro/onemedia-wordmark.webp" alt="" className="guaxi-intro__wordmark" />
      </div>
    </div>
  );
}

export default GuaxiIntro;

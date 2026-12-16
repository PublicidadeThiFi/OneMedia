import { useEffect, useRef, useState } from 'react';
import './guaxi-showcase.css';

/**
 * Seção de abertura da Home institucional: logo da OneMedia inteira, o Guaxi
 * sai de trás do ícone (os 4 traços), para na frente do nome "OneMedia",
 * mexe no celular e o painel de LED à direita da logo liga com o ícone.
 *
 * A cena roda 3 vezes a cada carregamento da página e para no último quadro
 * (Guaxi acenando, painel ligado). A rolagem da página fica livre.
 *
 * O vídeo tem transparência "empilhada": metade de cima é a cor, metade de
 * baixo é o canal alfa em cinza. Um shader WebGL junta as duas metades,
 * o que funciona em Chrome, Safari e Firefox com um único MP4 (H.264).
 * Sem WebGL, com movimento reduzido ou se o vídeo falhar, mostra o quadro
 * final parado com o painel ligado.
 */

type Phase = 'idle' | 'walk' | 'signal' | 'on';

const TOTAL_PLAYS = 3;
const SIGNAL_AT = 5.0; // s do vídeo: começa a mexer no celular
const PANEL_ON_AT = 5.6; // s do vídeo: painel liga
const CYCLE_END_AT = 9.6; // s do vídeo: fim de cada volta
const PAUSE_BETWEEN_MS = 1200; // tempo parado no fim de uma volta
const FADE_OUT_MS = 450;

const VERTEX_SHADER = `
attribute vec2 p;
varying vec2 uv;
void main() {
  uv = vec2((p.x + 1.0) * 0.5, (1.0 - p.y) * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `
precision mediump float;
uniform sampler2D tex;
varying vec2 uv;
void main() {
  vec3 color = texture2D(tex, vec2(uv.x, uv.y * 0.5)).rgb;
  float alpha = texture2D(tex, vec2(uv.x, 0.5 + uv.y * 0.5)).r;
  gl_FragColor = vec4(color * alpha, alpha);
}`;

type Renderer = { draw: () => void; dispose: () => void };

function createRenderer(canvas: HTMLCanvasElement, video: HTMLVideoElement): Renderer | null {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  };
  const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.clearColor(0, 0, 0, 0);

  return {
    draw: () => {
      if (video.readyState < 2) return;
      const w = video.videoWidth;
      const h = video.videoHeight / 2;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose: () => {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function GuaxiShowcase() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [staticMode, setStaticMode] = useState<boolean>(() => prefersReducedMotion());
  const [phase, setPhase] = useState<Phase>(() => (prefersReducedMotion() ? 'on' : 'idle'));
  const [hidden, setHidden] = useState(false); // Guaxi some entre uma volta e outra

  // Mede o cabeçalho fixo para a seção ocupar exatamente o resto da tela.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const measure = () => {
      const header = document.querySelector('header');
      const height = header instanceof HTMLElement ? header.offsetHeight : 0;
      if (height > 0) section.style.setProperty('--guaxi-header-h', `${height}px`);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    if (staticMode) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!video || !canvas || !section) return;

    const renderer = createRenderer(canvas, video);
    if (!renderer) {
      setStaticMode(true);
      setPhase('on');
      return;
    }

    let disposed = false;
    let plays = 0;
    let finished = false;
    let cycleEnding = false;
    let inView = false;
    let pendingRestart = false;
    let rafId = 0;
    const timers: number[] = [];

    const goStatic = () => {
      if (disposed) return;
      setStaticMode(true);
      setPhase('on');
      setHidden(false);
    };

    const loop = () => {
      if (disposed) return;
      renderer.draw();
      const t = video.currentTime;
      if (!cycleEnding) {
        if (t >= PANEL_ON_AT) setPhase('on');
        else if (t >= SIGNAL_AT) setPhase('signal');
        if (t >= CYCLE_END_AT) endCycle();
      }
      if (!video.paused) rafId = window.requestAnimationFrame(loop);
    };

    const startCycle = () => {
      if (disposed) return;
      plays += 1;
      cycleEnding = false;
      setPhase('walk');
      setHidden(false);
      video.currentTime = 0;
      const played = video.play();
      if (played && typeof played.catch === 'function') played.catch(goStatic);
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(loop);
    };

    function endCycle() {
      if (cycleEnding) return;
      cycleEnding = true;
      setPhase('on');
      if (plays >= TOTAL_PLAYS) {
        // Última volta: deixa terminar e para no quadro final.
        finished = true;
        return;
      }
      timers.push(
        window.setTimeout(() => {
          setHidden(true);
          timers.push(
            window.setTimeout(() => {
              video.pause();
              setPhase('idle');
              if (inView) startCycle();
              else pendingRestart = true; // retoma quando a seção voltar a aparecer
            }, FADE_OUT_MS),
          );
        }, PAUSE_BETWEEN_MS),
      );
    }

    const onEnded = () => {
      renderer.draw();
      if (!cycleEnding) endCycle();
    };
    const onSeeked = () => renderer.draw();
    const onError = () => goStatic();
    video.addEventListener('ended', onEnded);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('error', onError);

    // Só anima quando a seção está visível; pausa fora da tela.
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        inView = entry.isIntersecting && entry.intersectionRatio >= 0.3;
        if (pendingRestart && inView) {
          pendingRestart = false;
          startCycle();
          return;
        }
        if (finished || cycleEnding) return;
        if (inView) {
          if (plays === 0 || video.currentTime === 0) startCycle();
          else {
            const played = video.play();
            if (played && typeof played.catch === 'function') played.catch(goStatic);
            rafId = window.requestAnimationFrame(loop);
          }
        } else if (!video.paused) {
          video.pause();
        }
      },
      { threshold: [0, 0.3, 0.6] },
    );
    observer.observe(section);

    return () => {
      disposed = true;
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      video.pause();
      renderer.dispose();
    };
  }, [staticMode]);

  return (
    <section
      ref={sectionRef}
      className={`guaxi-show guaxi-show--${phase}${hidden ? ' guaxi-show--hidden' : ''}`}
      aria-label="OneMedia, gestão de mídia"
    >
      <div className="guaxi-show__stage">
        {/* Nome OneMedia (fica atrás do Guaxi) */}
        <img src="/intro/onemedia-wordmark.webp" alt="OneMedia, gestão de mídia" className="guaxi-show__wordmark" />

        {/* Guaxi */}
        {staticMode ? (
          <img src="/intro/guaxi-final.webp" alt="" aria-hidden="true" className="guaxi-show__guaxi" />
        ) : (
          <canvas ref={canvasRef} className="guaxi-show__guaxi" aria-hidden="true" />
        )}

        {/* Ícone, os 4 traços (fica na frente: o Guaxi sai de trás dele) */}
        <img src="/intro/onemedia-icon.webp" alt="" aria-hidden="true" className="guaxi-show__icon" />

        {/* Sinal saindo do celular */}
        <div className="guaxi-show__signal" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        {/* Painel de LED no fim da logo */}
        <div className="guaxi-show__billboard" aria-hidden="true">
          <div className="guaxi-show__screen">
            <div className="guaxi-show__screen-content">
              <img src="/intro/onemedia-icon.webp" alt="" className="guaxi-show__screen-icon" />
              <span className="guaxi-show__screen-text">OneMedia</span>
            </div>
            <div className="guaxi-show__screen-dots" />
            <div className="guaxi-show__screen-scan" />
          </div>
          <span className="guaxi-show__led-status" />
          <div className="guaxi-show__post guaxi-show__post--left" />
          <div className="guaxi-show__post guaxi-show__post--right" />
        </div>
        <div className="guaxi-show__ground" />
      </div>

      {!staticMode && (
        <video
          ref={videoRef}
          className="guaxi-show__source"
          src="/intro/guaxi-alpha.mp4"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
    </section>
  );
}

export default GuaxiShowcase;

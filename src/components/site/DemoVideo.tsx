import type { Ref } from 'react';
import './demo-video.css';

/** Vídeo de demonstração narrado, usado em /demonstracao e /fundadores. */
export function DemoVideo({ videoRef }: { videoRef?: Ref<HTMLVideoElement> }) {
  return (
    <>
      <video
        ref={videoRef}
        className="dm-video"
        controls
        playsInline
        preload="metadata"
        poster="/video/capa.webp"
        width={1600}
        height={900}
        aria-label="Vídeo de demonstração da OneMedia"
      >
        <source src="/video/onemedia-demonstracao.mp4" type="video/mp4" />
        <track kind="captions" src="/video/onemedia-demonstracao.vtt" srcLang="pt-BR" label="Português" />
      </video>
      <p className="dm-note">As empresas, pessoas e valores do vídeo são fictícios.</p>
    </>
  );
}

import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
// F13: utilities missing from the precompiled index.css (DOOH module).
import "./styles/dooh-utilities.css";
// Leaflet base styles (map). Import global para garantir que carregue antes do componente.
import "leaflet/dist/leaflet.css";
import { manualCacheRescueIfRequested, ensureLatestBuild } from "./versionGuard";
import { initSentry } from "./lib/sentry";

// Rastreamento de erros (Onda 0): antes de tudo, para pegar erros de carga.
initSentry();

// Arquivo solto fora de um campo de upload não deve abrir no navegador e tirar a pessoa da tela.
// Os campos (FileDropZone) tratam o arraste antes e marcam o evento como tratado.
if (typeof window !== "undefined") {
  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
  window.addEventListener("dragover", (e) => {
    if (!hasFiles(e) || e.defaultPrevented) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "none";
  });
  window.addEventListener("drop", (e) => {
    if (hasFiles(e) && !e.defaultPrevented) e.preventDefault();
  });
}

// Run cache guards ASAP (safe even without PWA/Service Worker)
void (async () => {
  await manualCacheRescueIfRequested();
  await ensureLatestBuild(true);
})();

// Also re-check when the tab becomes visible again (lightweight)
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    void ensureLatestBuild();
  }
});

createRoot(document.getElementById("root")!).render(<App />);

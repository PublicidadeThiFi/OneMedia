// Rastreamento de erros do painel (Onda 0). Só liga com VITE_SENTRY_DSN e fora
// de localhost (a pré-renderização do deploy e o dev local não enviam nada).
import * as Sentry from "@sentry/react";
import type { Breadcrumb, ErrorEvent } from "@sentry/react";

// Links públicos carregam o segredo no caminho (/p/:hash, /mapa/:token) e na
// query (?t=, ?m=). Nada disso pode sair do navegador do cliente.
const PUBLIC_PATH = /\/(public\/proposals|public\/media-map|public\/menu|p|mapa)\/[^/?#]+/g;

export function scrubUrl(url: string): string {
  return url.split(/[?#]/)[0].replace(PUBLIC_PATH, "/$1/:token");
}

function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb {
  const data = crumb.data;
  if (data) {
    for (const key of ["url", "from", "to"]) {
      if (typeof data[key] === "string") data[key] = scrubUrl(data[key] as string);
    }
  }
  if (typeof crumb.message === "string") crumb.message = scrubUrl(crumb.message);
  return crumb;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    if (event.request.url) event.request.url = scrubUrl(event.request.url);
    delete event.request.query_string;
    delete event.request.cookies;
    delete event.request.data;
    if (event.request.headers) {
      for (const name of Object.keys(event.request.headers)) {
        if (/^(authorization|cookie|referer)$/i.test(name)) delete event.request.headers[name];
      }
    }
  }
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  event.breadcrumbs = event.breadcrumbs?.map(scrubBreadcrumb);
  delete event.user;
  return event;
}

let enabled = false;

export function initSentry() {
  const dsn = String(import.meta.env.VITE_SENTRY_DSN || "").trim();
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  if (!dsn || !host || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)) return;

  Sentry.init({
    dsn,
    environment: String(import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE || "production"),
    release: String(import.meta.env.VITE_GIT_SHA || "") || undefined,
    tracesSampleRate: 0,
    dataCollection: { userInfo: false, cookies: false, httpBodies: [], urlQueryParams: false },
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
  enabled = true;
}

/** Envia um erro pego por uma tela de erro (ErrorBoundary). */
export function reportError(error: unknown, area: string) {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    scope.setTag("area", area);
    Sentry.captureException(error);
  });
}

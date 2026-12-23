import { useEffect, useState } from 'react';
import { useNavigation } from '../../contexts/NavigationContext';
import {
  isAnalyticsConfigured,
  isMeasuredPath,
  OPEN_CONSENT_EVENT,
  readAnalyticsConsent,
  saveAnalyticsConsent,
  trackEvent,
  trackPageView,
  type AnalyticsConsent,
} from '../../lib/analytics';
import './cookie-notice.css';

/** Aviso de cookies e medição de visitas das páginas públicas. */
export function CookieNotice({ path }: { path: string }) {
  const navigate = useNavigation();
  const [open, setOpen] = useState(() => isAnalyticsConfigured() && readAnalyticsConsent() === null);

  useEffect(() => {
    // Espera a página definir o próprio título.
    const timer = window.setTimeout(() => trackPageView(path), 600);
    return () => window.clearTimeout(timer);
  }, [path]);

  useEffect(() => {
    if (!isAnalyticsConfigured()) return;
    const reopen = () => setOpen(true);
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href^="https://wa.me/"]');
      if (link) trackEvent('whatsapp_click');
    };
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
      document.removeEventListener('click', onClick);
    };
  }, []);

  if (!open || !isMeasuredPath(path)) return null;

  const choose = (value: AnalyticsConsent) => {
    saveAnalyticsConsent(value);
    setOpen(false);
  };

  return (
    <section className="cookie-notice" aria-label="Aviso de cookies">
      <p>
        Podemos usar cookies do Google para contar as visitas e melhorar o site? Não usamos para publicidade.{' '}
        <button type="button" className="cookie-notice__link" onClick={() => navigate('/privacidade')}>
          Saiba mais
        </button>
      </p>
      <div className="cookie-notice__actions">
        <button type="button" onClick={() => choose('denied')}>Recusar</button>
        <button type="button" onClick={() => choose('granted')}>Aceitar</button>
      </div>
    </section>
  );
}

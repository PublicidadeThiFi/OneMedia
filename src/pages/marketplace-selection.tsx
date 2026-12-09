import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Send, Trash2, XCircle } from 'lucide-react';
import { MarketplaceShell } from '../components/marketplace/MarketplaceShell';
import { TurnstileWidget } from '../components/turnstile/TurnstileWidget';
import { useMarketplaceAuth } from '../contexts/MarketplaceAuthContext';
import { useNavigation } from '../contexts/NavigationContext';
import { createMarketplaceCustomerInquiry } from '../lib/marketplaceAccountApi';
import { getApiError } from '../lib/getApiError';
import {
  MarketplaceSelectionItem,
  SELECTION_EVENT,
  clearSelection,
  groupByPartner,
  readSelection,
  removeFromSelection,
} from '../lib/marketplaceSelection';
import { MENU_CART_UPDATED_EVENT, MenuCartItem, clearCart, formatDurationParts, readCart, removeFromCart } from '../lib/menuCart';
import { readMenuCartOrigin, type MenuCartOrigin } from '../lib/menuMarketplaceBridge';
import { createMenuRequest, fetchPublicMenuConfig } from '../lib/menuRequestApi';
import { fetchPublicMediaKit } from '../lib/publicMediaKit';
import { buildMenuUrl } from '../lib/menuFlow';
import { getCpfCnpjErrorMessage } from '../lib/validators';

const TYPE_LABEL: Record<string, string> = { MONTHLY: 'Mensal', BIWEEKLY: 'Bisemanal', CUSTOM: 'Sob consulta' };
const br = (iso: string) => iso.split('-').reverse().join('/');
const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const phoneDigits = (raw: string) => String(raw || '').replace(/\D/g, '');

type Result = { ok: boolean; message?: string };

function readMenuState(): { origin: MenuCartOrigin | null; items: MenuCartItem[] } {
  const origin = readMenuCartOrigin();
  const items = origin ? readCart().items : [];
  return { origin, items };
}

/**
 * Onda 6 (marketplace como porta única): um pedido só.
 * Junta a seleção do marketplace (uma solicitação por ponto, na conta do anunciante)
 * com o carrinho do cardápio do exibidor (pedido do cardápio, que o dono responde com orçamento).
 */
export default function MarketplaceSelectionPage() {
  const navigate = useNavigation();
  const { isAuthenticated, account } = useMarketplaceAuth();
  const [items, setItems] = useState<MarketplaceSelectionItem[]>(() => readSelection());
  const [menu, setMenu] = useState(() => readMenuState());
  const [menuCompany, setMenuCompany] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [menuResult, setMenuResult] = useState<{ ok: boolean; message?: string; trackUrl?: string | null } | null>(null);
  const [sentMarketplace, setSentMarketplace] = useState(0);

  const [contact, setContact] = useState({ name: '', email: '', phone: '', company: '', doc: '' });
  const [captchaKey, setCaptchaKey] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');

  const hasMenu = !!menu.origin && menu.items.length > 0;

  useEffect(() => {
    const update = () => setItems(readSelection());
    const updateMenu = () => setMenu(readMenuState());
    window.addEventListener(SELECTION_EVENT, update);
    window.addEventListener(MENU_CART_UPDATED_EVENT, updateMenu as EventListener);
    return () => {
      window.removeEventListener(SELECTION_EVENT, update);
      window.removeEventListener(MENU_CART_UPDATED_EVENT, updateMenu as EventListener);
    };
  }, []);

  useEffect(() => {
    if (!account) return;
    setContact((c) => ({
      ...c,
      name: c.name || account.name || '',
      email: c.email || account.email || '',
      phone: c.phone || account.phone || '',
    }));
  }, [account]);

  // Nome do exibidor e captcha do cardápio (o link pode ter vencido: aí o carrinho fica de fora).
  const originToken = menu.origin?.token ?? '';
  useEffect(() => {
    if (!originToken || !menu.origin) return;
    let cancelled = false;
    fetchPublicMediaKit({ token: originToken, flow: menu.origin.flow, ownerCompanyId: menu.origin.ownerCompanyId })
      .then((kit) => !cancelled && setMenuCompany(kit?.company?.name || ''))
      .catch(() => !cancelled && setMenuCompany(''));
    fetchPublicMenuConfig(originToken)
      .then((cfg) => {
        if (cancelled) return;
        const key = String(cfg?.captcha?.siteKey ?? '').trim();
        setCaptchaKey(cfg?.captcha?.enabled && key ? key : '');
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [originToken]);

  const menuProblem = useMemo(() => {
    if (!hasMenu || menuResult?.ok) return null;
    if (!contact.name.trim()) return 'Digite seu nome.';
    if (phoneDigits(contact.phone).length < 10) return 'Digite um WhatsApp/telefone válido (com DDD).';
    if (!isValidEmail(contact.email.trim())) return 'Digite um e-mail válido.';
    const docErr = contact.doc.trim() ? getCpfCnpjErrorMessage(contact.doc) : null;
    if (docErr) return docErr;
    if (captchaKey && !captchaToken) return 'Confirme o captcha para enviar.';
    return null;
  }, [hasMenu, menuResult, contact, captchaKey, captchaToken]);

  const send = async () => {
    if (items.length > 0 && !isAuthenticated) {
      navigate(`/marketplace/entrar?returnUrl=${encodeURIComponent('/marketplace/selecao')}`);
      return;
    }
    if (menuProblem) return;
    setSending(true);

    const next: Record<string, Result> = {};
    let okMarketplace = 0;
    for (const it of items) {
      try {
        await createMarketplaceCustomerInquiry({
          slug: it.slug,
          startDate: it.startDate,
          endDate: it.endDate,
          campaignType: it.campaignType,
          notes: notes.trim() || undefined,
        });
        next[it.slug] = { ok: true };
        okMarketplace += 1;
        removeFromSelection(it.slug);
      } catch (error) {
        next[it.slug] = { ok: false, message: getApiError(error, 'Não foi possível enviar este ponto.').message };
      }
      setResults({ ...next });
    }
    setSentMarketplace((n) => n + okMarketplace);

    let menuOk = !hasMenu || !!menuResult?.ok;
    if (hasMenu && menu.origin && !menuResult?.ok) {
      try {
        const res = await createMenuRequest({
          token: menu.origin.token,
          customerName: contact.name.trim(),
          customerEmail: contact.email.trim(),
          customerPhone: contact.phone.trim(),
          customerCompanyName: contact.company.trim() || undefined,
          customerCnpj: contact.doc.trim() || undefined,
          notes: notes.trim() || undefined,
          items: menu.items,
          flow: menu.origin.flow,
          ownerCompanyId: menu.origin.ownerCompanyId || undefined,
          captchaToken: captchaKey ? captchaToken : undefined,
        } as any);
        const requestId = String(res?.requestId || '').trim();
        const origin = menu.origin;
        setMenuResult({
          ok: true,
          trackUrl: requestId
            ? buildMenuUrl('/menu/enviado', { token: origin.token, flow: origin.flow, ownerCompanyId: origin.ownerCompanyId }, { rid: requestId })
            : null,
        });
        clearCart();
        menuOk = true;
      } catch (error: any) {
        const message = error?.response?.data?.message || error?.message || 'Não foi possível enviar o pedido do cardápio.';
        setMenuResult({ ok: false, message: String(message) });
        setCaptchaToken('');
        menuOk = false;
      }
    }

    setSending(false);
    const failed = Object.values(next).filter((r) => !r.ok).length;
    if (!failed && menuOk && !hasMenu) {
      clearSelection();
      navigate('/marketplace/solicitacoes?enviada=1');
    }
  };

  const groups = groupByPartner(items);
  const totalCount = items.length + (hasMenu ? menu.items.length : 0);
  const menuTrackUrl = menuResult?.ok ? menuResult.trackUrl ?? null : null;
  const allDone = totalCount === 0 && (menuResult?.ok || sentMarketplace > 0);

  return (
    <MarketplaceShell pageTitle="Seu pedido">
      <section className="marketplace-selection">
        <h1>Seu pedido</h1>
        <p className="marketplace-selection__intro">
          Peça vários pontos de uma vez, do marketplace e do cardápio que você recebeu. Cada exibidor recebe o pedido dos pontos
          dele e responde pela plataforma. Você ainda não será cobrado.
        </p>

        {(sentMarketplace > 0 || menuResult?.ok) && (
          <div className="marketplace-selection__ok" role="status">
            <CheckCircle2 aria-hidden="true" />
            <span>
              {sentMarketplace > 0 && `${sentMarketplace} ${sentMarketplace === 1 ? 'ponto do marketplace enviado' : 'pontos do marketplace enviados'}. `}
              {menuResult?.ok && 'Pedido do cardápio enviado. '}
              {!allDone && 'O que falhou continua abaixo.'}
            </span>
          </div>
        )}

        {allDone ? (
          <div className="marketplace-home-state">
            <h2>Pedido enviado</h2>
            <p>Os exibidores vão responder pela plataforma. Você pode acompanhar por aqui:</p>
            <div className="marketplace-selection__actions">
              {sentMarketplace > 0 && (
                <button type="button" className="marketplace-button marketplace-button--primary" onClick={() => navigate('/marketplace/solicitacoes?enviada=1')}>
                  Ver minhas solicitações
                </button>
              )}
              {menuTrackUrl && (
                <a className="marketplace-button" href={menuTrackUrl}>
                  Acompanhar pedido do cardápio
                </a>
              )}
            </div>
          </div>
        ) : totalCount === 0 ? (
          <div className="marketplace-home-state">
            <h2>Nenhum ponto no pedido</h2>
            <p>Abra um ponto, escolha o período e toque em "Adicionar à seleção".</p>
            <button type="button" className="marketplace-button marketplace-button--primary" onClick={() => navigate('/buscar')}>
              Buscar pontos
            </button>
          </div>
        ) : (
          <>
            {groups.map((g) => (
              <div key={g.partnerName} className="marketplace-selection__group">
                <h2>{g.partnerName || 'Exibidor'}</h2>
                <ul>
                  {g.items.map((it) => {
                    const r = results[it.slug];
                    return (
                      <li key={it.slug}>
                        <a
                          href={`/pontos/${it.slug}`}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            navigate(`/pontos/${it.slug}`);
                          }}
                        >
                          <strong>{it.name}</strong>
                        </a>
                        <span>{it.where}</span>
                        <span>
                          {TYPE_LABEL[it.campaignType]} · {br(it.startDate)} a {br(it.endDate)}
                        </span>
                        {r && !r.ok && (
                          <span className="marketplace-selection__error">
                            <XCircle aria-hidden="true" /> {r.message}
                          </span>
                        )}
                        <button type="button" aria-label={`Remover ${it.name}`} disabled={sending} onClick={() => removeFromSelection(it.slug)}>
                          <Trash2 aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            {hasMenu && menu.origin && (
              <div className="marketplace-selection__group">
                <h2>
                  {menuCompany ? `Cardápio de ${menuCompany}` : 'Do cardápio que você recebeu'}{' '}
                  <a className="marketplace-selection__menu-link" href={menu.origin.menuPath}>
                    adicionar mais
                  </a>
                </h2>
                <ul>
                  {menu.items.map((it) => {
                    const name = it.snapshot?.pointName || it.snapshot?.mediaPointName || 'Ponto';
                    const unit = it.snapshot?.unitLabel || it.snapshot?.mediaUnitLabel || '';
                    const where = [it.snapshot?.city, it.snapshot?.state].filter(Boolean).join(' - ');
                    return (
                      <li key={it.id}>
                        <strong>{unit ? `${name} · ${unit}` : name}</strong>
                        {where && <span>{where}</span>}
                        <span>Período: {formatDurationParts(it.duration)}</span>
                        <button type="button" aria-label={`Remover ${name}`} disabled={sending} onClick={() => removeFromCart(it.id)}>
                          <Trash2 aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {menuResult && !menuResult.ok && (
                  <span className="marketplace-selection__error">
                    <XCircle aria-hidden="true" /> {menuResult.message}
                  </span>
                )}
                <div className="marketplace-selection__contact">
                  <p>O exibidor responde a estes pontos com um orçamento. Confira seus dados:</p>
                  <label>
                    Nome
                    <input value={contact.name} maxLength={200} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
                  </label>
                  <label>
                    E-mail
                    <input type="email" value={contact.email} maxLength={200} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
                  </label>
                  <label>
                    WhatsApp
                    <input type="tel" value={contact.phone} maxLength={50} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
                  </label>
                  <label>
                    Empresa (opcional)
                    <input value={contact.company} maxLength={200} onChange={(e) => setContact({ ...contact, company: e.target.value })} />
                  </label>
                  <label>
                    CPF ou CNPJ (opcional)
                    <input value={contact.doc} maxLength={30} onChange={(e) => setContact({ ...contact, doc: e.target.value })} />
                  </label>
                  {captchaKey && (
                    <div className="marketplace-selection__captcha">
                      <TurnstileWidget key={menuResult?.message ?? 'captcha'} siteKey={captchaKey} onToken={setCaptchaToken} />
                    </div>
                  )}
                </div>
              </div>
            )}

            <label className="marketplace-selection__notes">
              Observações para os exibidores (opcional)
              <textarea value={notes} maxLength={3000} rows={3} onChange={(e) => setNotes(e.target.value)} />
            </label>

            {menuProblem && <p className="marketplace-selection__hint">{menuProblem}</p>}

            <div className="marketplace-selection__actions">
              <button
                type="button"
                className="marketplace-button marketplace-button--primary"
                disabled={sending || (!!menuProblem && !(items.length > 0 && !isAuthenticated))}
                onClick={send}
              >
                {sending ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Send aria-hidden="true" />}
                {items.length > 0 && !isAuthenticated
                  ? ' Entrar para enviar o pedido'
                  : ` Enviar pedido (${totalCount} ${totalCount === 1 ? 'item' : 'itens'})`}
              </button>
              <button type="button" className="marketplace-button" disabled={sending} onClick={() => navigate('/buscar')}>
                Adicionar mais pontos
              </button>
            </div>
          </>
        )}
      </section>
    </MarketplaceShell>
  );
}

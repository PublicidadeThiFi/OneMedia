import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Handshake, Images, LoaderCircle, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { PageHeader } from './om/PageHeader';
import apiClient from '../lib/apiClient';
import type { PublicMediaKitResponse } from '../lib/publicMediaKit';
import { MediaKitShareManager, copyText } from '../features/media-kit-sharing/MediaKitShareManager';
import './mediakit/media-kit.css';

type LinkKey = 'kit' | 'menu' | 'agency';

const LINKS: Array<{ key: LinkKey; icon: typeof Images; title: string; text: string }> = [
  {
    key: 'kit',
    icon: Images,
    title: 'Mídia Kit',
    text: 'Apresenta seus pontos com fotos, preços e mapa. O cliente só consulta.',
  },
  {
    key: 'menu',
    icon: ShoppingCart,
    title: 'Cardápio',
    text: 'O cliente escolhe os pontos, monta o carrinho e envia o pedido de proposta.',
  },
  {
    key: 'agency',
    icon: Handshake,
    title: 'Cardápio para agências',
    text: 'Igual ao Cardápio, com o acréscimo definido em Configurações › Empresa › Cardápio e agências.',
  },
];

function buildLink(key: LinkKey, token: string, ownerCompanyId: string): string {
  const url = new URL(key === 'kit' ? '/mk' : '/menu', window.location.origin);
  url.searchParams.set('token', token);
  if (ownerCompanyId) url.searchParams.set('ownerCompanyId', ownerCompanyId);
  if (key !== 'kit') url.searchParams.set('source', 'catalog');
  if (key === 'agency') url.searchParams.set('flow', 'agency');
  return url.toString();
}

/** Mídia Kit no painel: links prontos para enviar e mapa compartilhável. O que o cliente vê fica em PublicMediaKit. */
export function MediaKit() {
  const [ownerCompanyId, setOwnerCompanyId] = useState(
    () => (new URLSearchParams(window.location.search).get('ownerCompanyId') || '').trim(),
  );
  const [data, setData] = useState<PublicMediaKitResponse | null>(null);
  const [token, setToken] = useState('');
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState<LinkKey | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [kit, link] = await Promise.all([
        apiClient.get<PublicMediaKitResponse>('/media-kit', { params: { ownerCompanyId: ownerCompanyId || undefined } }),
        apiClient.get<{ token: string; expiresAt: string }>('/media-kit/share-link'),
      ]);
      setData(kit.data);
      setToken(link.data.token);
    } catch {
      setFailed(true);
    }
  }, [ownerCompanyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const owners = data?.ownerCompanies ?? [];
  const ownerValue = ownerCompanyId || data?.selectedOwnerCompanyId || owners[0]?.id || '';
  const pointsCount = data?.points.length ?? 0;
  const links = useMemo(
    () => (token ? Object.fromEntries(LINKS.map(({ key }) => [key, buildLink(key, token, ownerValue)])) as Record<LinkKey, string> : null),
    [token, ownerValue],
  );

  const copy = async (key: LinkKey, title: string) => {
    if (!links) return;
    if (!(await copyText(links[key]))) {
      toast.error('Não foi possível copiar. Clique em "Abrir" e copie o endereço da página.');
      return;
    }
    setCopied(key);
    // Marca o passo "Enviar o Mídia Kit" do teste grátis; falhar aqui não atrapalha a cópia.
    void apiClient.post('/trial/media-kit-shared').catch(() => undefined);
    toast.success(`Link do ${title} copiado.`);
    window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1800);
  };

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Mídia Kit"
        description="Mostre seus pontos para clientes e agências. Quem recebe o link abre sem precisar de login."
        dataTour="mediakit-overview"
      />

      <section className="mk-sec" data-tour="mediakit-sharing">
        <div className="mk-sec-h">
          <div>
            <h2>Links prontos para enviar</h2>
            <p>
              {data
                ? pointsCount
                  ? `${pointsCount} ${pointsCount === 1 ? 'ponto aparece' : 'pontos aparecem'} nestes links. Cada link copiado vale por 30 dias.`
                  : 'Nenhum ponto aparece ainda. No Inventário, abra um ponto e ligue a opção de mostrar no Mídia Kit.'
                : 'Copie e mande por WhatsApp ou e-mail.'}
            </p>
          </div>
          {owners.length > 1 ? (
            <label className="mk-owner">
              Empresa responsável
              <select value={ownerValue} onChange={(event) => setOwnerCompanyId(event.target.value)}>
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>{owner.name}{owner.isPrimary ? ' (principal)' : ''}</option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {failed ? (
          <div className="mk-fail" role="alert">
            <p>Não foi possível carregar os links do Mídia Kit.</p>
            <Button variant="outline" onClick={() => void load()}>Tentar de novo</Button>
          </div>
        ) : (
          <div className="mk-links">
            {LINKS.map(({ key, icon: Icon, title, text }) => (
              <article key={key} className="mk-link">
                <span className="om-ic om-ic--blue"><Icon className="om-ic-svg" aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
                <div className="mk-link-a">
                  <Button className="gap-2" disabled={!links} onClick={() => void copy(key, title)} aria-label={`Copiar link do ${title}`}>
                    {!links ? <LoaderCircle className="w-4 h-4 animate-spin" /> : copied === key ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied === key ? 'Copiado' : 'Copiar link'}
                  </Button>
                  {links ? (
                    <a className="om-btn-outline" href={links[key]} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${title} como o cliente vê`}>
                      <ExternalLink className="w-4 h-4" aria-hidden="true" /> Abrir
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <MediaKitShareManager points={data?.points ?? []} />
    </div>
  );
}

import { lazy, Suspense, useState, useEffect, useCallback, Component, ReactNode } from 'react';
import { Toaster } from 'sonner';
import { AuthProvider } from './contexts/AuthContext';
import { CompanyProvider } from './contexts/CompanyContext';
import { ProductAccessProvider } from './contexts/ProductAccessContext';
import { WaitlistProvider, useWaitlist } from './contexts/WaitlistContext';
import { NavigationContext, NavigateFunction, useNavigation } from './contexts/NavigationContext';
import { UploadQueueProvider } from './contexts/UploadQueueContext';
import { TutorialProvider } from './contexts/TutorialContext';
import { AdminAuthProvider } from './contexts/AdminAuthContext';
import { AssistantProvider } from './contexts/AssistantContext';
import { MarketplaceAuthProvider } from './contexts/MarketplaceAuthContext';
import { ENTERPRISE_SIGNUP_WAITLIST_ORIGIN, isEnterpriseSignupEnabled } from './lib/enterpriseSignup';
import { reportError } from './lib/sentry';

const InstitutionalHome = lazy(() => import('./pages/index'));
const MarketplaceIndex = lazy(() => import('./pages/marketplace-index'));
const MarketplaceSearch = lazy(() => import('./pages/marketplace-search'));
const MarketplaceCity = lazy(() => import('./pages/marketplace-city'));
const MarketplacePartner = lazy(() => import('./pages/marketplace-partner'));
const MarketplaceSelection = lazy(() => import('./pages/marketplace-selection'));
const MarketplacePoint = lazy(() => import('./pages/marketplace-point'));
const MarketplaceLogin = lazy(() => import('./pages/marketplace-login'));
const MarketplaceSignup = lazy(() => import('./pages/marketplace-signup'));
const MarketplaceAccount = lazy(() => import('./pages/marketplace-account'));
const MarketplaceResetPassword = lazy(() => import('./pages/marketplace-reset-password'));
const MarketplaceForgotPassword = lazy(() => import('./pages/marketplace-forgot-password'));
const MarketplaceVerifyEmail = lazy(() => import('./pages/marketplace-verify-email'));
const Cadastro = lazy(() => import('./pages/cadastro'));
const Login = lazy(() => import('./pages/login'));
const VerifyEmail = lazy(() => import('./pages/verify-email'));
const ForgotPassword = lazy(() => import('./pages/forgot-password'));
const ResetPassword = lazy(() => import('./pages/reset-password'));
const Dashboard = lazy(() => import('./pages/dashboard'));
const Contato = lazy(() => import('./pages/contato'));
const Termos = lazy(() => import('./pages/termos'));
const Privacidade = lazy(() => import('./pages/privacidade'));
const StatusPage = lazy(() => import('./pages/status'));
const Descadastrar = lazy(() => import('./pages/descadastrar'));
const Planos = lazy(() => import('./pages/planos'));
const PropostaPublica = lazy(() => import('./pages/proposta-publica'));
const MidiaKitPublico = lazy(() => import('./pages/midia-kit-publico'));
const MediaMapSharePage = lazy(() => import('./pages/media-map-share'));
const AcompanharCampanha = lazy(() => import('./pages/acompanhar-campanha'));
const CampoPage = lazy(() => import('./pages/campo'));
const VerificarAssinatura = lazy(() => import('./pages/verificar-assinatura'));
const MenuHome = lazy(() => import('./pages/menu'));
const MenuSelectUF = lazy(() => import('./pages/menu-uf'));
const MenuSelectCity = lazy(() => import('./pages/menu-cidades'));
const MenuPontosPlaceholder = lazy(() => import('./pages/menu-pontos'));
const MenuDetalhe = lazy(() => import('./pages/menu-detalhe'));
const MenuFaces = lazy(() => import('./pages/menu-faces'));
const MenuCarrinho = lazy(() => import('./pages/menu-carrinho'));
const MenuCheckout = lazy(() => import('./pages/menu-checkout'));
const MenuEnviado = lazy(() => import('./pages/menu-enviado'));
const MenuAcompanhar = lazy(() => import('./pages/menu-acompanhar'));
const MenuProposta = lazy(() => import('./pages/menu-proposta'));
const MenuDonoWorkspace = lazy(() => import('./pages/menu-dono-workspace'));
const MenuDonoEnviada = lazy(() => import('./pages/menu-dono-enviada'));
const MenuDonoRevisao = lazy(() => import('./pages/menu-dono-revisao'));
const MenuDonoAprovada = lazy(() => import('./pages/menu-dono-aprovada'));
const OAuthCallback = lazy(() => import('./pages/oauth-callback'));
const AdminLoginPage = lazy(() => import('./pages/admin-login'));
const AdminDashboardPage = lazy(() => import('./pages/admin-dashboard'));
const AdminNewsEditorPage = lazy(() => import('./pages/admin-news-editor'));
const NewsDetailPage = lazy(() => import('./pages/news-detail'));
const MainApp = lazy(() => import('./components/MainApp').then((m) => ({ default: m.MainApp })));

class RootErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }>{
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro inesperado';
    return { hasError: true, message: msg };
  }

  componentDidCatch(err: unknown) {
    console.error('Root render crashed:', err);
    reportError(err, 'root');
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-white px-6">
        <div className="max-w-lg w-full rounded-2xl border border-gray-200 p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-gray-900">Algo deu errado ao carregar o app</h1>
          <p className="mt-2 text-sm text-gray-600">
            Isso pode acontecer após uma atualização quando o navegador/CDN entrega arquivos em cache.
          </p>
          <p className="mt-3 text-xs text-gray-500 break-words">{this.state.message}</p>
          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            <button className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700" onClick={() => window.location.reload()}>
              Recarregar
            </button>
            <button className="inline-flex items-center justify-center rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50" onClick={() => (window.location.href = '/home?clearcache=1')}>
              Limpar cache e abrir o site
            </button>
          </div>
        </div>
      </div>
    );
  }
}

function AppRouteFallback() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-white px-6">
      <div className="max-w-md w-full rounded-2xl border border-gray-200 p-6 shadow-sm">
        <p className="text-sm text-gray-600">Carregando aplicativo…</p>
      </div>
    </div>
  );
}

function Suspended({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AppRouteFallback />}>{children}</Suspense>;
}

function RedirectTo({ path }: { path: string }) {
  const navigate = useNavigation();

  useEffect(() => {
    navigate(path);
  }, [navigate, path]);

  return <AppRouteFallback />;
}

function ReplaceLocationTo({ path }: { path: string }) {
  useEffect(() => {
    window.location.replace(path);
  }, [path]);

  return <AppRouteFallback />;
}

function safeDecodePathSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function WaitlistUrlBridge() {
  const { openWaitlist } = useWaitlist();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const origin = String(params.get('waitlist') || '').trim().slice(0, 120);
    if (!origin) return;

    openWaitlist(origin);
    params.delete('waitlist');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  });

  return null;
}

function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <WaitlistProvider>
      <WaitlistUrlBridge />
      {children}
    </WaitlistProvider>
  );
}

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <WaitlistProvider>{children}</WaitlistProvider>
    </AuthProvider>
  );
}

function MarketplaceAccountShell({ children }: { children: ReactNode }) {
  return <MarketplaceAuthProvider>{children}</MarketplaceAuthProvider>;
}

function AdminShell({ children }: { children: ReactNode }) {
  return <AdminAuthProvider>{children}</AdminAuthProvider>;
}

function InternalAppShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ProductAccessProvider>
        <CompanyProvider>
          <UploadQueueProvider>
            <TutorialProvider>
              <AssistantProvider>{children}</AssistantProvider>
            </TutorialProvider>
          </UploadQueueProvider>
        </CompanyProvider>
      </ProductAccessProvider>
    </AuthProvider>
  );
}

function wrap(shell: 'marketing' | 'auth' | 'admin' | 'internal' | 'marketplace' | 'none', children: ReactNode) {
  switch (shell) {
    case 'marketing':
      return <MarketingShell>{children}</MarketingShell>;
    case 'auth':
      return <AuthShell>{children}</AuthShell>;
    case 'admin':
      return <AdminShell>{children}</AdminShell>;
    case 'internal':
      return <InternalAppShell>{children}</InternalAppShell>;
    case 'marketplace':
      return <MarketplaceAccountShell>{children}</MarketplaceAccountShell>;
    default:
      return children;
  }
}

export default function App() {
  const getCurrentPath = () => window.location.pathname + window.location.search;
  const [currentPath, setCurrentPath] = useState(getCurrentPath());

  useEffect(() => {
    const handlePopState = () => setCurrentPath(getCurrentPath());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback<NavigateFunction>((path: string) => {
    if (getCurrentPath() === path) return;
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo(0, 0);
    // Telas já abertas (ex.: Campanhas) releem deep links como ?checking=<id>.
    window.dispatchEvent(new Event('onemedia:navigate'));
  }, []);

  const renderRoute = () => {
    const cleanPath = currentPath.split('?')[0].replace(/\/$/, '') || '/';

    if (cleanPath.startsWith('/p/')) {
      return wrap('none', <Suspended><PropostaPublica /></Suspended>);
    }
    if (cleanPath === '/mk') {
      return wrap('none', <Suspended><MidiaKitPublico /></Suspended>);
    }
    if (/^\/acompanhar\/[^/]+$/.test(cleanPath)) {
      return wrap('none', <Suspended><AcompanharCampanha /></Suspended>);
    }
    if (cleanPath === '/campo') {
      return wrap('none', <Suspended><CampoPage /></Suspended>);
    }
    if (/^\/descadastrar\/[^/]+$/.test(cleanPath)) {
      return wrap('none', <Suspended><Descadastrar /></Suspended>);
    }
    if (/^\/verificar\/[^/]+$/.test(cleanPath)) {
      return wrap('none', <Suspended><VerificarAssinatura /></Suspended>);
    }
    if (/^\/mapa\/[^/]+$/.test(cleanPath)) {
      return wrap('none', <Suspended><MediaMapSharePage /></Suspended>);
    }

    if (cleanPath === '/menu') return wrap('none', <Suspended><MenuHome /></Suspended>);
    if (cleanPath === '/menu/uf') return wrap('none', <Suspended><MenuSelectUF /></Suspended>);
    if (cleanPath === '/menu/cidades') return wrap('none', <Suspended><MenuSelectCity /></Suspended>);
    if (cleanPath === '/menu/pontos') return wrap('none', <Suspended><MenuPontosPlaceholder /></Suspended>);
    if (cleanPath === '/menu/detalhe') return wrap('none', <Suspended><MenuDetalhe /></Suspended>);
    if (cleanPath === '/menu/faces') return wrap('none', <Suspended><MenuFaces /></Suspended>);
    if (cleanPath === '/menu/carrinho') return wrap('none', <Suspended><MenuCarrinho /></Suspended>);
    if (cleanPath === '/menu/checkout') return wrap('none', <Suspended><MenuCheckout /></Suspended>);
    if (cleanPath === '/menu/enviado') return wrap('none', <Suspended><MenuEnviado /></Suspended>);
    if (cleanPath === '/menu/acompanhar') return wrap('none', <Suspended><MenuAcompanhar /></Suspended>);
    if (cleanPath === '/menu/proposta') return wrap('none', <Suspended><MenuProposta /></Suspended>);
    if (cleanPath === '/menu/dono') return wrap('none', <Suspended><MenuDonoWorkspace /></Suspended>);
    if (cleanPath === '/menu/dono/enviada') return wrap('none', <Suspended><MenuDonoEnviada /></Suspended>);
    if (cleanPath === '/menu/dono/revisao') return wrap('none', <Suspended><MenuDonoRevisao /></Suspended>);
    if (cleanPath === '/menu/dono/aprovada') return wrap('none', <Suspended><MenuDonoAprovada /></Suspended>);

    if (/^\/exibidor\/[0-9a-f-]{36}$/i.test(cleanPath)) {
      return wrap('marketplace', <Suspended><MarketplacePartner key={cleanPath} /></Suspended>);
    }
    if (/^\/cidades\/[a-z]{2}\/[a-z0-9-]+$/i.test(cleanPath)) {
      return wrap('marketplace', <Suspended><MarketplaceCity key={cleanPath} /></Suspended>);
    }
    const marketplacePointMatch = cleanPath.match(/^\/pontos\/([^/]+)$/);
    if (marketplacePointMatch) {
      return wrap('marketplace', (
        <Suspended>
          <MarketplacePoint slug={safeDecodePathSegment(marketplacePointMatch[1])} />
        </Suspended>
      ));
    }

    const newsDetailMatch = cleanPath.match(/^\/noticias\/([^/]+)$/);
    if (newsDetailMatch) {
      return wrap('auth', <Suspended><NewsDetailPage slug={decodeURIComponent(newsDetailMatch[1])} /></Suspended>);
    }

    if (cleanPath === '/admin') {
      return wrap('admin', <Suspended><AdminLoginPage /></Suspended>);
    }
    if (cleanPath === '/admin/dashboard') {
      return wrap('admin', <Suspended><AdminDashboardPage /></Suspended>);
    }
    if (cleanPath === '/admin/materias/nova') {
      return wrap('admin', <Suspended><AdminNewsEditorPage /></Suspended>);
    }
    const adminNewsEditMatch = cleanPath.match(/^\/admin\/materias\/([^/]+)\/editar$/);
    if (adminNewsEditMatch) {
      return wrap('admin', <Suspended><AdminNewsEditorPage articleId={decodeURIComponent(adminNewsEditMatch[1])} /></Suspended>);
    }

    if (cleanPath.startsWith('/app')) {
      const isDoohPath = cleanPath === '/app/dooh' || cleanPath.startsWith('/app/dooh/');
      const pagePath = cleanPath.replace('/app/', '').replace('/app', '');
      const initialPage = isDoohPath || !pagePath || pagePath === '' ? 'home' : (pagePath as any);
      return wrap('internal', <Suspended><MainApp key={cleanPath} initialPage={initialPage} /></Suspended>);
    }

    switch (cleanPath) {
      case '/':
        return wrap('marketplace', <Suspended><MarketplaceIndex /></Suspended>);
      case '/buscar':
        return wrap('marketplace', <Suspended><MarketplaceSearch /></Suspended>);
      case '/marketplace/selecao':
        return wrap('marketplace', <Suspended><MarketplaceSelection /></Suspended>);
      case '/marketplace/entrar':
        return wrap('marketplace', <Suspended><MarketplaceLogin /></Suspended>);
      case '/marketplace/cadastro':
        return wrap('marketplace', <Suspended><MarketplaceSignup /></Suspended>);
      case '/marketplace/solicitacoes':
        return wrap('marketplace', <Suspended><MarketplaceAccount section="solicitacoes" /></Suspended>);
      case '/marketplace/mensagens':
        return wrap('marketplace', <Suspended><MarketplaceAccount section="mensagens" /></Suspended>);
      case '/marketplace/perfil':
        return wrap('marketplace', <Suspended><MarketplaceAccount section="perfil" /></Suspended>);
      case '/marketplace/verificar-email':
        return wrap('marketplace', <Suspended><MarketplaceVerifyEmail /></Suspended>);
      case '/marketplace/esqueci-senha':
        return wrap('marketplace', <Suspended><MarketplaceForgotPassword /></Suspended>);
      case '/marketplace/redefinir-senha':
        return wrap('marketplace', <Suspended><MarketplaceResetPassword /></Suspended>);
      case '/home':
        return wrap('marketing', <Suspended><InstitutionalHome /></Suspended>);
      case '/signup':
      case '/cadastro':
        if (isEnterpriseSignupEnabled()) {
          return wrap('auth', <Suspended><Cadastro /></Suspended>);
        }
        return wrap(
          'marketing',
          <ReplaceLocationTo path={`/home?waitlist=${encodeURIComponent(ENTERPRISE_SIGNUP_WAITLIST_ORIGIN)}`} />,
        );
      case '/planos':
        return wrap('marketing', <Suspended><Planos /></Suspended>);
      case '/landing-mobile':
        return wrap('marketing', <ReplaceLocationTo path="/home" />);
      case '/login':
        return wrap('auth', <Suspended><Login /></Suspended>);
      case '/forgot-password':
        return wrap('auth', <Suspended><ForgotPassword /></Suspended>);
      case '/reset-password':
        return wrap('auth', <Suspended><ResetPassword /></Suspended>);
      case '/verify-email':
        return wrap('auth', <Suspended><VerifyEmail /></Suspended>);
      case '/oauth-callback':
        return wrap('auth', <Suspended><OAuthCallback /></Suspended>);
      case '/dashboard':
        return wrap('auth', <Suspended><Dashboard /></Suspended>);
      case '/contato':
        return wrap('marketing', <Suspended><Contato /></Suspended>);
      case '/termos':
        return wrap('marketing', <Suspended><Termos /></Suspended>);
      case '/privacidade':
        return wrap('marketing', <Suspended><Privacidade /></Suspended>);
      case '/status':
        return wrap('none', <Suspended><StatusPage /></Suspended>);
      default:
        return wrap('none', <RedirectTo path="/" />);
    }
  };

  return (
    <RootErrorBoundary>
      <NavigationContext.Provider value={navigate}>
        {renderRoute()}
        <Toaster richColors position="top-right" />
      </NavigationContext.Provider>
    </RootErrorBoundary>
  );
}

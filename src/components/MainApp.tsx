/**
 * MainApp - Internal application shell
 * Renders the sidebar and main content area for the OneMedia application
 * This is the authenticated user's main interface after login
 */

import {
  lazy,
  Suspense,
  useEffect,
  useState,
  useMemo,
  Component,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronRight, CircleHelp, CreditCard, LogOut, Menu, MessageSquareWarning, Sparkles, UserRound, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Sidebar, getOohPageCrumb, doohMenuItems, MobileTabBar } from "./Sidebar";
import imgLogo from "figma:asset/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png";
import "../styles/app-shell.css";
import "../styles/app-theme.css";
import { useAuth } from "../contexts/AuthContext";
import { useCompany } from "../contexts/CompanyContext";
import { useNavigation } from "../contexts/NavigationContext";
import { GlobalSearch } from "./header/GlobalSearch";
import { PlatformAnnouncementsBanner } from "./announcements/PlatformAnnouncementsBanner";
import { TwoFactorDeadlineBanner, TwoFactorRequiredScreen, needsTwoFactorSetup } from "./security/TwoFactorGate";
import { MarketplaceFixGuide } from "./marketplace/MarketplaceFixGuide";
import { useTrialCard } from "../lib/trialCard";
import { closeTrialNotice, isTrialNoticeClosed, trialEndLabel, trialNoticeFor } from "../lib/trialNotices";
import { TrialFirstSteps } from "./trial/TrialFirstSteps";
import { NoticesBell } from "./header/NoticesBell";
import type { Page } from "../types/app-page";
import { useTutorial } from "../contexts/TutorialContext";
import { TutorialOverlay } from "./tutorial/TutorialOverlay";
import { useAssistant } from "../contexts/AssistantContext";
import { AssistantLauncher } from "./assistant/AssistantLauncher";
import { getAssistantModuleLabel } from "../lib/assistant";
import { useProductAccess } from "../contexts/ProductAccessContext";
import {
  DOOH_SECTION_PATHS,
  getDoohSectionFromPath,
  getProductHomePath,
  getProductModuleFromPath,
  isSharedAppPath,
  type DoohFoundationSection,
} from "../lib/productNavigation";
import { DoohFoundationPage } from "./DoohFoundationPage";
import { reportError } from "../lib/sentry";
import { DoohIntroPage } from "./DoohIntroPage";
import { ReportProblemHost } from "./problem-report/ReportProblemDialog";
import { errorToText, openReportProblem } from "../lib/reportProblem";

const HomePage = lazy(() =>
  import("./HomePage").then((m) => ({ default: m.HomePage })),
);
const Dashboard = lazy(() =>
  import("../dashboard/DashboardHome").then((m) => ({ default: m.DashboardHome })),
);
const Inventory = lazy(() =>
  import("./Inventory").then((m) => ({ default: m.Inventory })),
);
const MediaMap = lazy(() =>
  import("./MediaMap").then((m) => ({ default: m.MediaMap })),
);
const Clients = lazy(() =>
  import("./Clients").then((m) => ({ default: m.Clients })),
);
const Products = lazy(() =>
  import("./Products").then((m) => ({ default: m.Products })),
);
const Proposals = lazy(() =>
  import("./Proposals").then((m) => ({ default: m.Proposals })),
);
const Campaigns = lazy(() =>
  import("./Campaigns").then((m) => ({ default: m.Campaigns })),
);
const Reservations = lazy(() =>
  import("./Reservations").then((m) => ({ default: m.Reservations })),
);
const Financial = lazy(() =>
  import("./Financial").then((m) => ({ default: m.Financial })),
);
const Messages = lazy(() =>
  import("./Messages").then((m) => ({ default: m.Messages })),
);
const MarketplaceInquiries = lazy(() =>
  import("./MarketplaceInquiries").then((m) => ({
    default: m.MarketplaceInquiries,
  })),
);
const MarketplaceManagement = lazy(() =>
  import("./MarketplaceManagement").then((m) => ({
    default: m.MarketplaceManagement,
  })),
);
const MediaKit = lazy(() =>
  import("./MediaKit").then((m) => ({ default: m.MediaKit })),
);
const Promotions = lazy(() =>
  import("./Promotions").then((m) => ({ default: m.Promotions })),
);
const Activities = lazy(() =>
  import("./Activities").then((m) => ({ default: m.Activities })),
);
const Settings = lazy(() =>
  import("./Settings").then((m) => ({ default: m.Settings })),
);

function PageFallback() {
  return (
    <div className="p-6">
      <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-500 shadow-sm">
        Carregando módulo…
      </div>
    </div>
  );
}

interface MainAppProps {
  initialPage?: Page;
}

class AppErrorBoundary extends Component<
  { children: ReactNode; onReset?: () => void },
  { hasError: boolean; error?: unknown }
> {
  state = { hasError: false, error: undefined };

  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown) {
    // Log to console for diagnostics
    // eslint-disable-next-line no-console
    console.error("Error in page render:", error);
    reportError(error, "page");
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6">
          <div className="border border-red-200 rounded-lg bg-red-50 p-6">
            <p className="text-red-700 font-medium mb-2">
              Ocorreu um erro ao abrir esta página.
            </p>
            <p className="text-sm text-red-700 mb-4">
              Tente novamente. Se continuar, relate o problema para a nossa equipe.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: undefined });
                  this.props.onReset?.();
                }}
                className="px-3 py-2 rounded bg-white border"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={() => openReportProblem(errorToText(this.state.error))}
                className="px-3 py-2 rounded bg-white border"
              >
                Relatar problema
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children as ReactNode;
  }
}

export function MainApp({ initialPage = "home" }: MainAppProps) {
  const [currentPage, setCurrentPage] = useState<Page>(initialPage);
  // Celular: a barra de cima não cabe tudo; Tutorial e Sair vão para o menu "⋮".
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 639px)").matches,
  );
  useEffect(() => {
    const mq = typeof window !== "undefined" ? window.matchMedia?.("(max-width: 639px)") : null;
    if (!mq) return;
    const on = () => setIsNarrow(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  // Sync with URL-based navigation (e.g. /app/settings?tab=subscription)
  useEffect(() => {
    setCurrentPage(initialPage);
  }, [initialPage]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, logout, authReady } = useAuth();
  const { hasTutorialForModule, openModuleTutorial, setCurrentModule } =
    useTutorial();
  const { setScreenContext, setIsOpen: setIsAssistantOpen } = useAssistant();
  const navigate = useNavigation();
  const {
    isLoading: isProductAccessLoading,
    error: productAccessError,
    activeModule,
    availableModules,
    hasModule,
    setActiveModule,
    refreshProductAccess,
  } = useProductAccess();

  const currentPathname =
    typeof window !== "undefined" ? window.location.pathname : "/app/home";
  const requestedModule = getProductModuleFromPath(currentPathname);
  const currentDoohSection = getDoohSectionFromPath(currentPathname);
  // Configurações e assinatura servem aos dois módulos (ex.: conta só com DOOH).
  const sharedPath = isSharedAppPath(currentPathname);

  const {
    isBlocked,
    blockReason,
    blockMessage,
    daysRemainingInTrial,
    subscription,
    company,
  } = useCompany();

  // Tema novo do painel: vale também para modais e menus (abrem fora desta árvore).
  useEffect(() => {
    document.body.classList.add("om-app");
    return () => document.body.classList.remove("om-app");
  }, []);
  const { info: trialCard } = useTrialCard();
  const cardBound = trialCard?.status === "BOUND";
  const trialExpired = isBlocked && blockReason === "TRIAL_EXPIRED";
  // Fim do teste vale para a conta toda: o aviso aparece também no DOOH.
  const [compareClosed, setCompareClosed] = useState(false);
  const activeTrialNotice = cardBound ? null : trialNoticeFor(daysRemainingInTrial);
  const trialEnding =
    activeTrialNotice === "compare" && (compareClosed || isTrialNoticeClosed("compare", company?.id))
      ? null
      : activeTrialNotice;
  const trialNotice = trialExpired || trialEnding !== null;

  useEffect(() => {
    if (requestedModule !== "OOH" || currentPage === "dooh-intro") return;
    setCurrentModule(currentPage);
  }, [currentPage, requestedModule, setCurrentModule]);

  useEffect(() => {
    const currentPath =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search}`
        : requestedModule === "DOOH"
          ? "/app/dooh"
          : `/app/${currentPage}`;

    setScreenContext({
      currentModule: requestedModule === "OOH" ? currentPage : "home",
      currentPath,
      currentTitle:
        requestedModule === "OOH"
          ? getAssistantModuleLabel(currentPage)
          : `DOOH · ${currentDoohSection}`,
    });
  }, [
    currentDoohSection,
    currentPage,
    requestedModule,
    setScreenContext,
  ]);

  const pastDueGraceDaysLeft = useMemo(() => {
    if (isBlocked) return null;
    if (!subscription) return null;
    if (String(subscription.status) !== "EM_ATRASO") return null;
    if (!subscription.currentPeriodEnd) return null;

    const due = new Date(subscription.currentPeriodEnd as any);
    if (Number.isNaN(due.getTime())) return null;

    const dayMs = 24 * 60 * 60 * 1000;
    const graceEnd = due.getTime() + 3 * dayMs;
    const leftMs = graceEnd - Date.now();

    if (leftMs <= 0) return 0;
    return Math.ceil(leftMs / dayMs);
  }, [isBlocked, subscription?.status, subscription?.currentPeriodEnd]);

  // IMPORTANT: On a full page reload (F5), the AuthProvider needs a moment
  // to bootstrap /auth/me using the persisted auth session (sessionStorage / refresh token).
  // While authReady=false we must NOT redirect yet.
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      navigate("/login");
      return;
    }

    // New SSO users may have no company yet. Force onboarding flow.
    if (user.onboardingCompleted === false) {
      navigate("/cadastro");
    }
  }, [authReady, user, navigate]);

  useEffect(() => {
    if (!authReady || !user || user.onboardingCompleted === false) return;
    if (isProductAccessLoading || productAccessError) return;

    if (hasModule(requestedModule)) {
      if (activeModule !== requestedModule) {
        setActiveModule(requestedModule);
      }
      return;
    }

    const fallbackModule = availableModules[0] ?? null;
    if (!fallbackModule) return;

    if (sharedPath) {
      if (activeModule !== fallbackModule) setActiveModule(fallbackModule);
      return;
    }

    setActiveModule(fallbackModule);
    const fallbackPath = getProductHomePath(fallbackModule);
    if (currentPathname !== fallbackPath) {
      navigate(fallbackPath);
    }
  }, [
    activeModule,
    authReady,
    availableModules,
    currentPathname,
    hasModule,
    isProductAccessLoading,
    navigate,
    productAccessError,
    requestedModule,
    setActiveModule,
    sharedPath,
    user,
  ]);

  if (!authReady) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="text-sm text-gray-500">Carregando...</div>
      </div>
    );
  }

  if (!user) {
    // Never render a blank screen: show a minimal fallback and a safe way back to login.
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50 p-6">
        <div className="w-full max-w-md bg-white border border-gray-200 rounded-xl p-6 text-center">
          <p className="text-gray-900 mb-2">Sua sessão expirou.</p>
          <p className="text-sm text-gray-600 mb-4">
            Você precisa entrar novamente para continuar.
          </p>
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="w-full px-4 py-2 rounded-lg bg-[#4F46E5] text-white hover:opacity-95"
          >
            Ir para o login
          </button>
        </div>
      </div>
    );
  }

  // Avoid rendering the internal shell when onboarding is pending.
  // The redirect effect will take the user to /cadastro.
  if (user.onboardingCompleted === false) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="text-sm text-gray-500">
          Redirecionando para concluir o cadastro…
        </div>
      </div>
    );
  }

  // Administrativo sem 2FA depois do prazo: o servidor recusa o resto do painel.
  if (needsTwoFactorSetup(user)) {
    return <TwoFactorRequiredScreen />;
  }

  if (isProductAccessLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="text-sm text-gray-500">
          Carregando módulos contratados…
        </div>
      </div>
    );
  }

  if (productAccessError) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50 p-6">
        <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 text-center shadow-sm">
          <p className="font-medium text-gray-900">
            Não foi possível validar o acesso aos módulos.
          </p>
          <p className="mt-2 text-sm text-gray-600">{productAccessError}</p>
          <button
            type="button"
            onClick={() => void refreshProductAccess()}
            className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (availableModules.length === 0) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50 p-6">
        <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 text-center shadow-sm">
          <p className="font-medium text-gray-900">
            Nenhum módulo OneMedia está disponível para esta empresa.
          </p>
          <p className="mt-2 text-sm text-gray-600">
            O backend não concedeu acesso a OOH nem a DOOH.
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-4 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Sair
          </button>
        </div>
      </div>
    );
  }

  const shellModule =
    sharedPath && !hasModule(requestedModule)
      ? availableModules[0] ?? requestedModule
      : requestedModule;

  if (!hasModule(requestedModule) && !sharedPath) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="text-sm text-gray-500">Ajustando módulo disponível…</div>
      </div>
    );
  }

  const crumb =
    requestedModule === "DOOH" && currentPage !== "settings"
      ? {
          group: "Telas digitais",
          label: doohMenuItems.find((i) => i.id === currentDoohSection)?.label ?? "Visão geral",
        }
      : getOohPageCrumb(currentPage);
  const userInitials =
    (user.name || user.email || "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?";
  const openSettingsTab = (tab: "profile" | "subscription") => {
    setCurrentPage("settings");
    setIsMobileMenuOpen(false);
    navigate(`/app/settings?tab=${tab}`);
  };

  const goToSubscriptionSettings = (module?: string) => {
    setCurrentPage("settings");
    setIsMobileMenuOpen(false);
    navigate(module === "DOOH" ? "/app/settings?tab=subscription&need=dooh" : "/app/settings?tab=subscription");
  };

  // Sem DOOH contratado: mostra primeiro o que é o módulo e os preços.
  const openContractModule = (module?: string) => {
    if (module !== "DOOH") return goToSubscriptionSettings(module);
    setCurrentPage("dooh-intro");
    setIsMobileMenuOpen(false);
    navigate("/app/dooh-intro");
  };

  const handleOpenCurrentTutorial = () => {
    if (!hasTutorialForModule(currentPage)) return;
    openModuleTutorial(currentPage, {
      initialStepIndex: 0,
      trackProgress: false,
    });
  };

  const currentPageHasTutorial = requestedModule === "OOH" && hasTutorialForModule(currentPage);

  // Keep URL and visible module in sync.
  // This avoids getting visually back to Mídia Map while the browser URL
  // still points to /app/inventory, which breaks repeated deep-links.
  const handleNavigate = (page: Page) => {
    setCurrentPage(page);
    setIsMobileMenuOpen(false);

    const targetPath = `/app/${page}`;
    navigate(targetPath);
  };

  const handleModuleChange = (module: "OOH" | "DOOH") => {
    if (!hasModule(module)) return;
    setActiveModule(module);
    setIsMobileMenuOpen(false);
    navigate(getProductHomePath(module));
  };

  const handleDoohNavigate = (section: DoohFoundationSection) => {
    setIsMobileMenuOpen(false);
    navigate(DOOH_SECTION_PATHS[section]);
  };

  // Só faz sentido nas telas iniciais; quem já perdeu o acesso vê o aviso de fim do teste.
  const showFirstSteps =
    daysRemainingInTrial !== null &&
    (requestedModule === "DOOH" ? currentDoohSection === "home" : currentPage === "home");

  // Render the current page content
  const renderContent = () => {
    if (requestedModule === "DOOH") {
      return <DoohFoundationPage section={currentDoohSection} />;
    }

    switch (currentPage) {
      case "home":
        return <HomePage />;

      case "dashboard":
        return <Dashboard onNavigate={handleNavigate} />;

      case "inventory":
        return <Inventory />;

      case "mediamap":
        return <MediaMap />;

      case "clients":
        return <Clients />;

      case "products":
        return <Products />;

      case "proposals":
        return <Proposals onNavigate={handleNavigate} />;

      case "campaigns":
        return <Campaigns />;

      case "reservations":
        return <Reservations />;

      case "financial":
        return <Financial />;

      case "messages":
        return <Messages />;

      case "marketplace-inquiries":
        return <MarketplaceInquiries />;

      case "marketplace-management":
        return <MarketplaceManagement />;

      case "mediakit":
        return <MediaKit />;

      case "promotions":
        return <Promotions />;

      case "activities":
        return <Activities />;

      case "settings":
        return <Settings />;

      case "dooh-intro":
        return <DoohIntroPage onContract={() => goToSubscriptionSettings("DOOH")} />;

      case "superadmin":
        // A página Super Admin foi incorporada a Configurações › Empresa.
        return <Settings />;

      default:
        return <HomePage />;
    }
  };

  return (
    <>
      <div className="om-app-root flex h-screen overflow-hidden">
        {/* Desktop Sidebar - hidden on mobile */}
        <div className="hidden md:block">
          <Sidebar
            currentPage={currentPage}
            onNavigate={handleNavigate}
            isSuperAdmin={Boolean(user?.isSuperAdmin)}
            activeModule={shellModule}
            availableModules={availableModules}
            onModuleChange={handleModuleChange}
            currentDoohSection={currentDoohSection}
            onDoohNavigate={handleDoohNavigate}
            onContractModule={(module) => openContractModule(module)}
          />
        </div>

        {/* Mobile Menu Overlay */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Mobile Sidebar Drawer */}
        <div
          className={`fixed inset-y-0 left-0 z-50 w-80 transform transition-transform duration-300 ease-in-out md:hidden ${
            isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="relative h-full">
            {/* Close Button */}
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute top-4 right-4 p-2 text-gray-600 hover:bg-gray-100 rounded-lg z-10"
            >
              <X className="w-6 h-6" />
            </button>

            <Sidebar
              currentPage={currentPage}
              onNavigate={handleNavigate}
              isSuperAdmin={Boolean(user?.isSuperAdmin)}
              isMobile={true}
              activeModule={shellModule}
              availableModules={availableModules}
              onModuleChange={handleModuleChange}
              currentDoohSection={currentDoohSection}
              onDoohNavigate={handleDoohNavigate}
              onContractModule={(module) => openContractModule(module)}
            />
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden w-full">
          {/* Top Bar */}
          <header className="om-tb">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="om-icon-btn om-only-mobile"
              aria-label="Abrir menu"
            >
              <Menu />
            </button>
            <img src={imgLogo} alt="OneMedia" className="om-tb-logo om-only-mobile" />

            <div className="om-crumbs">
              {crumb.group ? (
                <>
                  <span>{crumb.group}</span>
                  <ChevronRight />
                </>
              ) : null}
              <b>{crumb.label}</b>
            </div>

            <div className="om-tb-search">{requestedModule === "OOH" ? <GlobalSearch /> : null}</div>

            <div className="om-tb-r">
              {requestedModule === "OOH" ? (
                <button
                  type="button"
                  onClick={() => setIsAssistantOpen(true)}
                  className="om-guaxi-btn"
                  aria-label="Abrir o Guaxi, assistente da plataforma"
                >
                  <img src="/home/guaxi-avatar.webp" alt="" />
                  {!isNarrow && <span>Guaxi</span>}
                </button>
              ) : null}
              {!isNarrow ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className="om-icon-btn" aria-label="Ajuda" title="Ajuda">
                      <CircleHelp />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {currentPageHasTutorial ? (
                      <DropdownMenuItem onSelect={() => window.setTimeout(handleOpenCurrentTutorial, 0)}>
                        <Sparkles className="h-4 w-4" /> Tutorial desta tela
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem onSelect={() => window.setTimeout(openReportProblem, 0)}>
                      <MessageSquareWarning className="h-4 w-4" /> Relatar problema
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
              <NoticesBell />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="om-me" aria-label="Menu da conta">
                    <span className="om-av">{userInitials}</span>
                    <span className="om-me-txt">
                      <b>{user.name}</b>
                      <small>{company?.name ?? user.email}</small>
                    </span>
                    <ChevronDown className="om-me-chev" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="om-menu">
                  <div className="om-menu-h">
                    <span className="om-av">{userInitials}</span>
                    <span>
                      <b>{user.name}</b>
                      <small>{user.email}</small>
                    </span>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => openSettingsTab("profile")}>
                    <UserRound className="h-4 w-4" /> Minha conta
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => openSettingsTab("subscription")}>
                    <CreditCard className="h-4 w-4" /> Plano e pagamento
                  </DropdownMenuItem>
                  {currentPageHasTutorial ? (
                    <DropdownMenuItem onSelect={() => window.setTimeout(handleOpenCurrentTutorial, 0)}>
                      <Sparkles className="h-4 w-4" /> Tutorial desta tela
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem onSelect={() => window.setTimeout(openReportProblem, 0)}>
                    <MessageSquareWarning className="h-4 w-4" /> Relatar problema
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => logout()}>
                    <LogOut className="h-4 w-4" /> Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <TwoFactorDeadlineBanner />
          <PlatformAnnouncementsBanner />

          {(requestedModule === "OOH" || trialNotice) &&
            (isBlocked ||
              trialEnding !== null ||
              (pastDueGraceDaysLeft !== null && pastDueGraceDaysLeft > 0)) && (
            <div
              className={
                "px-4 md:px-8 py-3 border-b " +
                (isBlocked
                  ? "bg-red-50 border-red-200"
                  : "bg-amber-50 border-amber-200")
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm">
                  {isBlocked ? (
                    <span className="text-red-700">
                      {trialExpired && cardBound
                        ? "Seu teste grátis acabou. A cobrança no cartão cadastrado está em processamento e a conta é liberada assim que for confirmada."
                        : trialExpired
                          ? "Seu teste terminou. Seus dados estão guardados. Assine para voltar a criar e alterar."
                          : blockMessage ?? "Sua conta está com acesso restrito."}
                    </span>
                  ) : pastDueGraceDaysLeft !== null &&
                    pastDueGraceDaysLeft > 0 ? (
                    <span className="text-amber-800">
                      Não identificamos o pagamento da renovação. Você tem{" "}
                      {pastDueGraceDaysLeft} dia(s) para regularizar antes do
                      bloqueio total.
                    </span>
                  ) : (
                    <span className="text-amber-800">
                      {trialEnding === "ending"
                        ? `Seu teste termina em ${trialEndLabel(company?.trialEndsAt)}. Assine para continuar sem parar.`
                        : `Seu teste vai até ${trialEndLabel(company?.trialEndsAt)}. Compare os planos com calma. Nada é cobrado automaticamente.`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToSubscriptionSettings()}
                    className="px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:opacity-95"
                    style={{ background: isBlocked ? "#dc2626" : "#b45309", color: "#fff", whiteSpace: "nowrap" }}
                  >
                    {isBlocked
                      ? blockReason === "STORAGE_EXCEEDED" ||
                        blockReason === "TRAFFIC_EXCEEDED"
                        ? "Comprar mídia extra"
                        : trialExpired
                          ? cardBound
                            ? "Ver assinatura"
                            : "Assinar agora"
                          : "Regularizar assinatura"
                      : trialEnding === "ending"
                        ? "Escolher meu plano"
                        : "Ver planos"}
                  </button>
                  {!isBlocked && trialEnding === "compare" ? (
                    <button
                      type="button"
                      aria-label="Fechar aviso"
                      className="px-3 py-2 rounded-lg text-sm font-medium text-amber-800"
                      onClick={() => {
                        closeTrialNotice("compare", company?.id);
                        setCompareClosed(true);
                      }}
                    >
                      Fechar
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {/* Page Content */}
          <main className="flex-1 overflow-y-auto">
            <AppErrorBoundary
              onReset={() => window.dispatchEvent(new Event("app:navigation"))}
            >
              {showFirstSteps ? <TrialFirstSteps key={company?.id} companyId={company?.id} /> : null}
              <Suspense fallback={<PageFallback />}>{renderContent()}</Suspense>
            </AppErrorBoundary>
          </main>
          {requestedModule === "OOH" ? (
            <MobileTabBar
              currentPage={currentPage}
              onNavigate={handleNavigate}
              onMore={() => setIsMobileMenuOpen(true)}
            />
          ) : null}
        </div>
      </div>
      <ReportProblemHost />
      {requestedModule === "OOH" ? <MarketplaceFixGuide /> : null}
      {requestedModule === "OOH" ? <TutorialOverlay /> : null}
      {requestedModule === "OOH" ? <AssistantLauncher /> : null}
    </>
  );
}

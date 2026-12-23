import {
  Activity,
  BarChart3,
  Calendar,
  CalendarClock,
  FileText,
  FolderOpen,
  Globe,
  House,
  Inbox,
  Lock,
  LayoutDashboard,
  ListMusic,
  Map,
  MapPin,
  Megaphone,
  MessageSquare,
  MonitorPlay,
  Package,
  Settings as SettingsIcon,
  Store,
  Tag,
  Users,
  Wallet,
  Menu as MenuIcon,
} from "lucide-react";
import type { Page } from "../types/app-page";
import imgLogo from "figma:asset/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png";
import { useCompany } from "../contexts/CompanyContext";
import { useAuth } from "../contexts/AuthContext";
import { getMultiOwnerLabel } from "../lib/plans";
import type { PlatformModule } from "../lib/platformAccess";
import {
  DOOH_SECTION_LABELS,
  type DoohFoundationSection,
} from "../lib/productNavigation";

interface SidebarProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  isSuperAdmin: boolean;
  isMobile?: boolean;
  activeModule: PlatformModule;
  availableModules: PlatformModule[];
  onModuleChange: (module: PlatformModule) => void;
  currentDoohSection?: DoohFoundationSection;
  onDoohNavigate?: (section: DoohFoundationSection) => void;
  /** Módulo não contratado: leva para a Assinatura. */
  onContractModule?: (module: PlatformModule) => void;
}

const oohMenuItems = [
  { id: "home", label: "Início", icon: House, group: "" },
  { id: "dashboard", label: "Painel", icon: LayoutDashboard, group: "" },
  { id: "clients", label: "Clientes", icon: Users, group: "Comercial" },
  { id: "proposals", label: "Propostas", icon: FileText, group: "Comercial" },
  { id: "products", label: "Produtos e serviços", icon: Package, group: "Comercial" },
  { id: "promotions", label: "Promoções", icon: Tag, group: "Comercial" },
  { id: "inventory", label: "Inventário", icon: MapPin, group: "Mídia" },
  { id: "mediamap", label: "Mídia Map", icon: Map, group: "Mídia" },
  { id: "mediakit", label: "Mídia Kit", icon: Globe, group: "Mídia" },
  { id: "reservations", label: "Reservas", icon: Calendar, group: "Mídia" },
  { id: "campaigns", label: "Campanhas", icon: Megaphone, group: "Operação" },
  { id: "financial", label: "Financeiro", icon: Wallet, group: "Operação" },
  { id: "marketplace-inquiries", label: "Solicitações", icon: Inbox, group: "Marketplace" },
  { id: "marketplace-management", label: "Gestão do Marketplace", icon: Store, group: "Marketplace" },
  { id: "messages", label: "Mensagens", icon: MessageSquare, group: "Equipe" },
  { id: "activities", label: "Atividades", icon: Activity, group: "Equipe" },
] as const;

/** Grupo e nome da tela, para o caminho no topo do painel. */
export function getOohPageCrumb(page: string): { group: string; label: string } {
  if (page === "settings") return { group: "", label: "Configurações" };
  if (page === "dooh-intro") return { group: "", label: "Telas digitais" };
  if (page === "superadmin") return { group: "", label: "Configurações" };
  const item = oohMenuItems.find((i) => i.id === page);
  return item ? { group: item.group, label: item.label } : { group: "", label: "" };
}

// Área de permissão de cada item (itens com "sem acesso" somem do menu).
const PAGE_AREA: Record<string, string> = {
  dashboard: "reports",
  inventory: "inventory",
  clients: "clients",
  products: "inventory",
  proposals: "proposals",
  campaigns: "campaigns",
  reservations: "proposals",
  financial: "finance",
  messages: "clients",
  "marketplace-inquiries": "marketplace",
  "marketplace-management": "marketplace",
  mediakit: "inventory",
  promotions: "inventory",
  activities: "reports",
};

export const doohMenuItems: Array<{
  id: DoohFoundationSection;
  label: string;
  icon: typeof House;
}> = [
  { id: "home", label: DOOH_SECTION_LABELS.home, icon: House },
  { id: "screens", label: DOOH_SECTION_LABELS.screens, icon: MonitorPlay },
  { id: "library", label: DOOH_SECTION_LABELS.library, icon: FolderOpen },
  { id: "playlists", label: DOOH_SECTION_LABELS.playlists, icon: ListMusic },
  { id: "scheduling", label: DOOH_SECTION_LABELS.scheduling, icon: CalendarClock },
  { id: "reports", label: DOOH_SECTION_LABELS.reports, icon: BarChart3 },
];

export function Sidebar({
  currentPage,
  onNavigate,
  isSuperAdmin,
  activeModule,
  availableModules,
  onModuleChange,
  currentDoohSection = "home",
  onDoohNavigate,
  onContractModule,
}: SidebarProps) {
  const { subscription, plan, pointsLimit, pointsUsed, daysRemainingInTrial } = useCompany();
  const { user: authUser } = useAuth();
  const blockedAreas = authUser?.permissions || null;
  const visibleOohItems = oohMenuItems.filter(
    (item) => !blockedAreas || blockedAreas[PAGE_AREA[item.id] ?? ""] !== "none",
  );
  const canSwitchProducts = availableModules.length > 1;
  const groups: Array<{ group: string; items: typeof visibleOohItems }> = [];
  for (const item of visibleOohItems) {
    const last = groups[groups.length - 1];
    if (last && last.group === item.group) last.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  const finiteLimit = Number.isFinite(pointsLimit) && pointsLimit > 0;
  const usagePct = finiteLimit ? Math.min(100, Math.round((pointsUsed / pointsLimit) * 100)) : 0;
  const settingsActive =
    currentPage === "settings" &&
    (activeModule === "OOH" || (typeof window !== "undefined" && window.location.pathname.startsWith("/app/settings")));

  return (
    <div className="om-sb">
      <div className="om-sb-top">
        <img src={imgLogo} alt="OneMedia" className="om-sb-logo" />
      </div>

      <div className="om-seg" role="group" aria-label="Módulo">
        {(["OOH", "DOOH"] as PlatformModule[]).map((module) => {
          const granted = availableModules.includes(module);
          const selected = activeModule === module;
          return (
            <button
              key={module}
              type="button"
              disabled={granted ? !canSwitchProducts && !selected : !onContractModule}
              onClick={() => (granted ? onModuleChange(module) : onContractModule?.(module))}
              className={`om-seg-btn${selected ? " is-on" : ""}${granted ? "" : " is-locked"}`}
              aria-pressed={selected}
              title={granted ? `Abrir ${module === "OOH" ? "mídia fixa (OOH)" : "telas digitais (DOOH)"}` : `${module} não contratado: clique para ver os planos`}
            >
              <i className="om-dot" style={{ background: module === "OOH" ? "#2563eb" : "#dc2626" }} />
              {module === "OOH" ? "Mídia fixa" : "Telas digitais"}
              {!granted && <Lock className="om-seg-lock" />}
            </button>
          );
        })}
      </div>

      <nav className="om-nav" data-tour="home-sidebar-navigation">
        {activeModule === "OOH"
          ? groups.map(({ group, items }) => (
              <div key={group || "top"} className="om-nav-g">
                {group ? <div className="om-nav-label">{group}</div> : null}
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id as Page)}
                      className={`om-nav-a${isActive ? " is-active" : ""}`}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))
          : (
              <>
                {doohMenuItems.map((item, index) => {
                  const Icon = item.icon;
                  const isActive = currentDoohSection === item.id && !settingsActive;
                  return (
                    <div key={item.id} className="om-nav-g om-nav-g--flat">
                      {index === 1 ? <div className="om-nav-label">Telas</div> : null}
                      <button
                        type="button"
                        onClick={() => onDoohNavigate?.(item.id)}
                        className={`om-nav-a${isActive ? " is-active" : ""}`}
                        aria-current={isActive ? "page" : undefined}
                      >
                        <Icon />
                        <span>{item.label}</span>
                      </button>
                    </div>
                  );
                })}
              </>
            )}
      </nav>

      <div className="om-sb-foot">
        {activeModule === "OOH" ? (
          <button
            type="button"
            className="om-plan"
            onClick={() => onNavigate("settings")}
            title={subscription ? `Ver plano e pagamento · ${getMultiOwnerLabel(subscription.maxOwnersPerMediaPoint)}` : "Ver plano e pagamento"}
          >
            <span className="om-plan-h">
              <b>{plan?.name ? `Plano ${plan.name.replace(/^plano\s+/i, "")}` : "Seu plano"}</b>
              <span>Gerenciar</span>
            </span>
            {finiteLimit ? (
              <>
                <span className="om-bar"><i style={{ width: `${usagePct}%` }} /></span>
                <small>{pointsUsed} de {pointsLimit} pontos usados</small>
              </>
            ) : (
              <small>Pontos ilimitados</small>
            )}
            {daysRemainingInTrial !== null && <small className="om-plan-trial">{daysRemainingInTrial} dias de teste restantes</small>}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className={`om-nav-a${settingsActive ? " is-active" : ""}`}
          aria-current={settingsActive ? "page" : undefined}
        >
          <SettingsIcon />
          <span>{activeModule === "DOOH" ? "Configurações e assinatura" : "Configurações"}</span>
        </button>
      </div>
    </div>
  );
}

const MOBILE_TAB_IDS: Page[] = ["home", "proposals", "inventory", "campaigns"] as Page[];

/** Barra inferior do celular: atalhos para as telas mais usadas e "Mais" abre o menu completo. */
export function MobileTabBar({
  currentPage,
  onNavigate,
  onMore,
}: {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  onMore: () => void;
}) {
  const { user: authUser } = useAuth();
  const blockedAreas = authUser?.permissions || null;
  const tabs = oohMenuItems.filter(
    (item) =>
      MOBILE_TAB_IDS.includes(item.id) &&
      (!blockedAreas || blockedAreas[PAGE_AREA[item.id] ?? ""] !== "none"),
  );
  const inTabs = tabs.some((t) => t.id === currentPage);
  return (
    <nav className="om-tabbar" aria-label="Atalhos do painel">
      {tabs.map((item) => {
        const Icon = item.icon;
        const active = currentPage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`om-tab${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <Icon aria-hidden="true" />
            <span>{item.id === "inventory" ? "Pontos" : item.label}</span>
          </button>
        );
      })}
      <button type="button" className={`om-tab${!inTabs ? " is-active" : ""}`} onClick={onMore}>
        <MenuIcon aria-hidden="true" />
        <span>Mais</span>
      </button>
    </nav>
  );
}

import { useNavigation } from "../contexts/NavigationContext";
import { fixPath, fixStepFor, writeFixSession, type FixSession } from "../lib/marketplaceFixes";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CAMPAIGN_OPTIONS,
  suggestCampaigns,
  suggestHighlights,
  suggestLongDescription,
  suggestShortDescription,
} from "../lib/marketplaceSuggestions";
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileWarning,
  History,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { useCompany } from "../contexts/CompanyContext";
import { publicMarketplacePointPath } from "../lib/publicMarketplacePointLink";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { resolveUploadsUrl } from "../lib/format";
import {
  fetchMarketplaceModerationProfiles,
  fetchMarketplaceModerationReports,
  updateMarketplaceModerationProfile,
  updateMarketplaceModerationReport,
} from "../lib/marketplaceModerationApi";
import type {
  MarketplaceModerationProfileItem,
  MarketplaceModerationReportItem,
  MarketplacePointHighlight,
  MarketplacePointPublicationStatus,
  MarketplaceReportStatus,
} from "../types/marketplace";

const publicationLabels: Record<MarketplacePointPublicationStatus, string> = {
  DRAFT: "Rascunho",
  PUBLISHED: "Publicado",
  SUSPENDED: "Suspenso",
};

const reportStatusLabels: Record<MarketplaceReportStatus, string> = {
  OPEN: "Aberta",
  REVIEWING: "Em análise",
  RESOLVED: "Resolvida",
  DISMISSED: "Descartada",
};

const reasonLabels: Record<string, string> = {
  INACCURATE_INFORMATION: "Informações incorretas",
  UNAVAILABLE: "Ponto indisponível ou inexistente",
  DUPLICATE: "Anúncio duplicado",
  INAPPROPRIATE_CONTENT: "Conteúdo impróprio",
  FRAUD_OR_SCAM: "Suspeita de fraude ou golpe",
  OTHER: "Outro motivo",
};

type ModerationDialogAction =
  | "START_REVIEW"
  | "REOPEN_REVIEW"
  | "RESOLVE"
  | "DISMISS"
  | "SUSPEND";

type PendingModerationAction = {
  report: MarketplaceModerationReportItem;
  action: ModerationDialogAction;
};

const moderationHistoryLabels: Record<string, string> = {
  ANALYSIS_STARTED: "Análise iniciada",
  ANALYSIS_REOPENED: "Análise reaberta",
  RETURNED_TO_OPEN: "Denúncia devolvida para aberta",
  RESOLVED: "Denúncia resolvida",
  DISMISSED: "Denúncia descartada",
  POINT_SUSPENDED: "Anúncio suspenso e denúncia resolvida",
};

function moderationActionConfig(action: ModerationDialogAction) {
  switch (action) {
    case "START_REVIEW":
      return {
        title: "Iniciar análise",
        description: "A denúncia passará para o status Em análise.",
        noteLabel: "Nota da análise (opcional)",
        placeholder: "Registre o que será verificado pela equipe.",
        required: false,
        status: "REVIEWING" as MarketplaceReportStatus,
        suspendPoint: false,
        submitLabel: "Iniciar análise",
      };
    case "REOPEN_REVIEW":
      return {
        title: "Reabrir análise",
        description:
          "A denúncia encerrada voltará para Em análise. O histórico anterior será preservado.",
        noteLabel: "Motivo da reabertura (opcional)",
        placeholder:
          "Explique por que a denúncia precisa ser analisada novamente.",
        required: false,
        status: "REVIEWING" as MarketplaceReportStatus,
        suspendPoint: false,
        submitLabel: "Reabrir análise",
      };
    case "RESOLVE":
      return {
        title: "Resolver denúncia",
        description: "Registre a conclusão antes de encerrar a denúncia.",
        noteLabel: "Conclusão da resolução",
        placeholder:
          "Descreva o que foi verificado e como a denúncia foi resolvida.",
        required: true,
        status: "RESOLVED" as MarketplaceReportStatus,
        suspendPoint: false,
        submitLabel: "Resolver denúncia",
      };
    case "DISMISS":
      return {
        title: "Descartar denúncia",
        description: "Informe por que a denúncia não será acolhida.",
        noteLabel: "Motivo do descarte",
        placeholder: "Explique objetivamente o motivo do descarte.",
        required: true,
        status: "DISMISSED" as MarketplaceReportStatus,
        suspendPoint: false,
        submitLabel: "Descartar denúncia",
      };
    case "SUSPEND":
      return {
        title: "Suspender anúncio",
        description:
          "Esta ação suspenderá o anúncio público e marcará a denúncia como resolvida.",
        noteLabel: "Motivo da suspensão",
        placeholder:
          "Informe o motivo que justifica retirar o anúncio do marketplace.",
        required: true,
        status: "RESOLVED" as MarketplaceReportStatus,
        suspendPoint: true,
        submitLabel: "Suspender e resolver",
      };
  }
}

function legacyNoteLabel(status: MarketplaceReportStatus) {
  if (status === "RESOLVED") return "Conclusão da resolução";
  if (status === "DISMISSED") return "Motivo do descarte";
  return "Nota da análise";
}

function moderationNoteEntries(report: MarketplaceModerationReportItem) {
  const entries = [
    { label: "Nota da análise", value: report.notes?.analysis },
    { label: "Conclusão da resolução", value: report.notes?.resolution },
    { label: "Motivo do descarte", value: report.notes?.dismissal },
    { label: "Motivo da suspensão", value: report.notes?.suspension },
  ];
  return entries.filter(
    (entry): entry is { label: string; value: string } =>
      Boolean(entry.value),
  );
}

function errorMessage(error: unknown) {
  const data = (error as any)?.response?.data;
  const message = data?.message;
  if (Array.isArray(message)) return message.join(" ");
  if (typeof message === "object" && message?.message) return message.message;
  return String(message || "Não foi possível concluir a ação.");
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function ProfileEditor({
  item,
  onSaved,
  companyEnabled,
}: {
  item: MarketplaceModerationProfileItem;
  onSaved: (item: MarketplaceModerationProfileItem) => void;
  companyEnabled: boolean;
}) {
  const navigateTo = useNavigation();
  const startFix = (target: MarketplaceModerationProfileItem, only?: string) => {
    const labels = only ? [only] : target.readiness.missing;
    const session: FixSession = {
      pointId: target.mediaPointId,
      pointName: target.point.name,
      steps: labels.map(fixStepFor),
      index: 0,
    };
    const first = session.steps[0];
    if (first.target === "profile" && labels.length === 1) {
      document.getElementById("mkt-short-description")?.focus();
      return;
    }
    writeFixSession(session);
    if (first.target !== "profile" && first.target !== "company") navigateTo(fixPath(session, first));
  };

  const [status, setStatus] = useState<MarketplacePointPublicationStatus>(
    item.profile?.status || "DRAFT",
  );
  const [shortDescription, setShortDescription] = useState(
    item.profile?.shortDescription || "",
  );
  const [longDescription, setLongDescription] = useState(
    item.profile?.longDescription || "",
  );
  const [featuredRank, setFeaturedRank] = useState(
    item.profile?.featuredRank || 0,
  );
  const [verified, setVerified] = useState(Boolean(item.profile?.verifiedAt));
  const [campaigns, setCampaigns] = useState(
    (item.profile?.campaignUseCases || []).join("\n"),
  );
  const [highlights, setHighlights] = useState<MarketplacePointHighlight[]>(
    item.profile?.highlights || [],
  );
  const [saving, setSaving] = useState(false);
  const campaignList = campaigns
    .split("\n")
    .map((value) => value.trim())
    .filter(Boolean);
  const toggleCampaign = (value: string) => {
    const next = campaignList.includes(value)
      ? campaignList.filter((c) => c !== value)
      : [...campaignList, value];
    setCampaigns(next.join("\n"));
  };
  const setHighlight = (index: number, patch: Partial<MarketplacePointHighlight>) =>
    setHighlights((list) => list.map((h, i) => (i === index ? { ...h, ...patch } : h)));
  // Preenche só o que está vazio com textos sugeridos a partir do ponto.
  const fillEmpty = () => {
    if (!shortDescription.trim()) setShortDescription(suggestShortDescription(item.point));
    if (!longDescription.trim()) setLongDescription(suggestLongDescription(item.point));
    if (!campaigns.trim()) setCampaigns(suggestCampaigns(item.point).join("\n"));
    if (!highlights.some((h) => h.title.trim())) setHighlights(suggestHighlights(item.point));
    toast.success("Sugestões preenchidas. Revise e ajuste antes de salvar.");
  };

  useEffect(() => {
    setStatus(item.profile?.status || "DRAFT");
    setShortDescription(item.profile?.shortDescription || "");
    setLongDescription(item.profile?.longDescription || "");
    setFeaturedRank(item.profile?.featuredRank || 0);
    setVerified(Boolean(item.profile?.verifiedAt));
    setCampaigns((item.profile?.campaignUseCases || []).join("\n"));
    setHighlights(item.profile?.highlights || []);
  }, [item]);

  const save = async () => {
    try {
      setSaving(true);
      const updated = await updateMarketplaceModerationProfile(
        item.mediaPointId,
        {
          status,
          shortDescription,
          longDescription,
          featuredRank,
          verified,
          campaignUseCases: campaigns
            .split("\n")
            .map((value) => value.trim())
            .filter(Boolean),
          highlights: highlights
            .filter((h) => h.title.trim())
            .slice(0, 8)
            .map((h) => ({
              title: h.title.trim(),
              description: h.description?.trim() || null,
              icon: h.icon || null,
            })),
        },
      );
      onSaved(updated);
      toast.success("Conteúdo do marketplace atualizado.");
    } catch (error) {
      const missing = (error as any)?.response?.data?.missing;
      toast.error(
        Array.isArray(missing) && missing.length
          ? `Pendências: ${missing.join(", ")}`
          : errorMessage(error),
      );
    } finally {
      setSaving(false);
    }
  };

  const publicPath = publicMarketplacePointPath(item.profile?.slug, item.profile?.status, companyEnabled);
  const copyPublicLink = async () => {
    if (!publicPath) return;
    try {
      await navigator.clipboard.writeText(new URL(publicPath, window.location.origin).href);
      toast.success("Link público do ponto copiado.");
    } catch { toast.error("Não foi possível copiar o link. Abra a página e copie o endereço."); }
  };

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 border-b border-gray-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium text-indigo-600">Edição pública</p>
          <h2 className="mt-1 text-xl font-semibold text-gray-950">
            {item.point.name}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {[item.point.city, item.point.state].filter(Boolean).join(" - ") ||
              "Localização não informada"}
          </p>
        </div>
        {publicPath ? (
          <div className="flex flex-wrap gap-3">
            <a href={publicPath} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700">
              <Eye className="h-4 w-4" /> Ver página pública
            </a>
            <button type="button" onClick={() => void copyPublicLink()}
              className="text-sm font-medium text-indigo-600 underline-offset-4 hover:underline">Copiar link</button>
          </div>
        ) : <p className="text-xs text-gray-500">O link público fica disponível quando o ponto e o Marketplace estiverem publicados.</p>}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="rounded-xl bg-indigo-50 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
            Popularidade — 30 dias
          </p>
          <p className="mt-1 text-2xl font-semibold text-indigo-950">
            {item.metrics.popularityScore}
          </p>
        </div>
        <div className="rounded-xl bg-amber-50 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-amber-700">
            Denúncias abertas
          </p>
          <p className="mt-1 text-2xl font-semibold text-amber-950">
            {item.metrics.openReports}
          </p>
        </div>
        <div
          className={`rounded-xl p-3 ${
            item.readiness.isReady ? "bg-emerald-50" : "bg-red-50"
          }`}
        >
          <p className="text-xs font-medium uppercase tracking-wide text-gray-700">
            Prontidão
          </p>
          <p className="mt-1 font-semibold text-gray-950">
            {item.readiness.isReady ? "Pronto para publicar" : "Com pendências"}
          </p>
        </div>
      </div>

      {!item.readiness.isReady ? (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <div>
            <strong>Pendências:</strong> clique em cada item para ir direto ao que falta.
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.readiness.missing.map((label) => (
              <button
                key={label}
                type="button"
                className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-100"
                title={fixStepFor(label).hint}
                onClick={() => startFix(item, label)}
              >
                {label} →
              </button>
            ))}
            {item.readiness.missing.length > 1 ? (
              <button
                type="button"
                className="rounded-lg px-3 py-1 text-xs font-semibold text-white"
                style={{ background: "#4f46e5" }}
                onClick={() => startFix(item)}
              >
                Resolver tudo passo a passo
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-sm font-medium text-gray-700">
          Status da publicação
          <select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as MarketplacePointPublicationStatus)
            }
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-indigo-500"
          >
            <option value="DRAFT">Rascunho</option>
            <option value="PUBLISHED">Publicado</option>
            <option value="SUSPENDED">Suspenso</option>
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-gray-700">
          Prioridade nos destaques
          <input
            type="number"
            min={0}
            max={10000}
            value={featuredRank}
            onChange={(event) =>
              setFeaturedRank(Number(event.target.value || 0))
            }
            className="w-full rounded-xl border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-indigo-500"
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
        <p className="text-sm text-indigo-950">
          <strong>Sem ideias?</strong> Preenchemos textos de exemplo a partir do nome, tipo e cidade do ponto. Você revisa antes de salvar.
        </p>
        <button
          type="button"
          onClick={fillEmpty}
          className="inline-flex items-center gap-2 rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
        >
          <Sparkles className="h-4 w-4" /> Preencher campos vazios
        </button>
      </div>

      <div className="mt-4 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-gray-700">Descrição curta</span>
          <button type="button" className="text-xs font-medium text-indigo-600 hover:underline"
            onClick={() => setShortDescription(suggestShortDescription(item.point))}>Usar sugestão</button>
        </div>
        <p className="text-xs text-gray-500">Aparece nos cartões da busca. Uma ou duas frases dizendo onde fica e para quem é bom.</p>
        <textarea
          id="mkt-short-description"
          value={shortDescription}
          onChange={(event) => setShortDescription(event.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Ex.: Painel na principal avenida do bairro, visto por quem vai e volta do trabalho."
          className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
        />
        <p className="text-right text-xs text-gray-400">{shortDescription.length}/500</p>
      </div>

      <div className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-gray-700">Descrição completa</span>
          <button type="button" className="text-xs font-medium text-indigo-600 hover:underline"
            onClick={() => setLongDescription(suggestLongDescription(item.point))}>Usar sugestão</button>
        </div>
        <p className="text-xs text-gray-500">Aparece na página do ponto. Conte o entorno, o público e o que torna o ponto especial.</p>
        <textarea
          value={longDescription}
          onChange={(event) => setLongDescription(event.target.value)}
          maxLength={6000}
          rows={6}
          className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
        />
        <p className="text-right text-xs text-gray-400">{longDescription.length}/6000</p>
      </div>

      <div className="mt-2 space-y-2">
        <span className="text-sm font-medium text-gray-700">Campanhas recomendadas</span>
        <p className="text-xs text-gray-500">Toque para marcar os tipos de campanha que combinam com o ponto.</p>
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...CAMPAIGN_OPTIONS, ...campaignList])).map((option) => {
            const active = campaignList.includes(option);
            return (
              <button
                key={option}
                type="button"
                onClick={() => toggleCampaign(option)}
                aria-pressed={active}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-gray-300 bg-white text-gray-700 hover:border-indigo-400"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          placeholder="Outro tipo de campanha (Enter para adicionar)"
          onKeyDown={(event) => {
            const value = (event.target as HTMLInputElement).value.trim();
            if (event.key === "Enter" && value) {
              event.preventDefault();
              if (!campaignList.includes(value)) setCampaigns([...campaignList, value].join("\n"));
              (event.target as HTMLInputElement).value = "";
            }
          }}
          className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
        />
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-gray-700">Diferenciais</span>
          <button type="button" className="text-xs font-medium text-indigo-600 hover:underline"
            onClick={() => setHighlights(suggestHighlights(item.point))}>Usar sugestão</button>
        </div>
        <p className="text-xs text-gray-500">Até 8 destaques curtos que aparecem na página do ponto.</p>
        {highlights.map((h, index) => (
          <div key={index} className="marketplace-highlight-row">
            <input
              type="text"
              value={h.title}
              maxLength={80}
              placeholder="Título (ex.: Exposição 24 horas)"
              onChange={(event) => setHighlight(index, { title: event.target.value })}
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={h.description || ""}
              maxLength={200}
              placeholder="Descrição curta (opcional)"
              onChange={(event) => setHighlight(index, { description: event.target.value })}
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              aria-label="Remover diferencial"
              onClick={() => setHighlights((list) => list.filter((_, i) => i !== index))}
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-500 hover:text-red-600"
            >
              Remover
            </button>
          </div>
        ))}
        {highlights.length < 8 && (
          <button
            type="button"
            onClick={() => setHighlights((list) => [...list, { title: "", description: null, icon: null }])}
            className="rounded-xl border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-600 hover:border-indigo-400 hover:text-indigo-700"
          >
            + Adicionar diferencial
          </button>
        )}
      </div>

      <label className="mt-4 flex items-center gap-3 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={verified}
          onChange={(event) => setVerified(event.target.checked)}
          className="h-4 w-4 rounded border-gray-300 text-indigo-600"
        />
        Marcar conteúdo como revisado pela empresa
      </label>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Salvar conteúdo
        </button>
      </div>
    </section>
  );
}

export function MarketplaceManagement() {
  const [tab, setTab] = useState<"profiles" | "reports">("profiles");
  // Deep link (?pointId=&q=): volta do guia de pendências para o ponto certo.
  const initialLink = useMemo(() => {
    const sp = new URLSearchParams(window.location.search);
    return { pointId: sp.get("pointId"), q: sp.get("q") || "" };
  }, []);
  const [query, setQuery] = useState(initialLink.q);
  const [debouncedQuery, setDebouncedQuery] = useState(initialLink.q);
  const [profileStatus, setProfileStatus] = useState<
    MarketplacePointPublicationStatus | ""
  >("");
  const [reportStatus, setReportStatus] = useState<
    MarketplaceReportStatus | ""
  >("");
  const [profiles, setProfiles] = useState<MarketplaceModerationProfileItem[]>(
    [],
  );
  const [reports, setReports] = useState<MarketplaceModerationReportItem[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(
    initialLink.pointId,
  );
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [companyEnabled, setCompanyEnabled] = useState(true);
  const { user } = useAuth();
  const { updateCompanyData } = useCompany() as any;
  const [enabling, setEnabling] = useState(false);
  const enableMarketplace = async () => {
    setEnabling(true);
    try {
      await updateCompanyData({ marketplaceEnabled: true });
      setCompanyEnabled(true);
      toast.success("Marketplace ligado. Só os pontos com perfil publicado aparecem na vitrine.");
    } catch {
      toast.error("Não foi possível ligar o Marketplace agora.");
    } finally {
      setEnabling(false);
    }
  };
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] =
    useState<PendingModerationAction | null>(null);
  const [moderationNote, setModerationNote] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(
    () => setPage(1),
    [debouncedQuery, profileStatus, reportStatus, tab],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const request =
      tab === "profiles"
        ? fetchMarketplaceModerationProfiles(
            {
              q: debouncedQuery || undefined,
              status: profileStatus,
              page,
              pageSize: 20,
            },
            controller.signal,
          ).then((response) => {
            setProfiles(response.items);
            setCompanyEnabled(response.company.marketplaceEnabled);
            setTotal(response.pagination.total);
            setTotalPages(response.pagination.totalPages || 1);
            setSelectedProfileId((current) =>
              response.items.some((item) => item.mediaPointId === current)
                ? current
                : response.items[0]?.mediaPointId || null,
            );
          })
        : fetchMarketplaceModerationReports(
            {
              q: debouncedQuery || undefined,
              status: reportStatus,
              page,
              pageSize: 20,
            },
            controller.signal,
          ).then((response) => {
            setReports(response.items);
            setTotal(response.pagination.total);
            setTotalPages(response.pagination.totalPages || 1);
          });

    request
      .catch((error) => {
        if ((error as any)?.code !== "ERR_CANCELED")
          toast.error(errorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedQuery, page, profileStatus, refreshVersion, reportStatus, tab]);

  const refresh = useCallback(
    () => setRefreshVersion((version) => version + 1),
    [],
  );

  const selectedProfile = useMemo(
    () =>
      profiles.find((item) => item.mediaPointId === selectedProfileId) || null,
    [profiles, selectedProfileId],
  );

  const saveProfile = (updated: MarketplaceModerationProfileItem) => {
    setProfiles((items) =>
      items.map((item) =>
        item.mediaPointId === updated.mediaPointId ? updated : item,
      ),
    );
  };

  const openReportAction = (
    report: MarketplaceModerationReportItem,
    action: ModerationDialogAction,
  ) => {
    setModerationNote("");
    setPendingAction({ report, action });
  };

  const closeReportAction = () => {
    if (actionId) return;
    setPendingAction(null);
    setModerationNote("");
  };

  const submitReportAction = async () => {
    if (!pendingAction) return;
    const config = moderationActionConfig(pendingAction.action);
    const note = moderationNote.trim();
    if (config.required && !note) {
      toast.error(`Informe ${config.noteLabel.toLowerCase()}.`);
      return;
    }

    try {
      setActionId(pendingAction.report.id);
      const updated = await updateMarketplaceModerationReport(
        pendingAction.report.id,
        {
          status: config.status,
          note: note || undefined,
          suspendPoint: config.suspendPoint,
        },
      );
      setReports((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(
        config.suspendPoint
          ? "Anúncio suspenso e denúncia resolvida."
          : "Denúncia atualizada.",
      );
      setPendingAction(null);
      setModerationNote("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-[1500px] space-y-5">
        <header className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-indigo-600">
              Marketplace OneMedia
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-gray-950">
              Publicação e moderação
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Controle o conteúdo público, a ordem dos destaques e as denúncias
              recebidas.
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </header>

        {!companyEnabled && tab === "profiles" ? (
          <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <strong>O Marketplace ainda não está ligado para a sua empresa.</strong>
              <p className="mt-1">
                Você já pode preparar os perfis dos pontos (fotos, descrição e preço) e publicá-los aqui.
                Eles só aparecem na vitrine pública do Marketplace depois que a participação da empresa for ligada.
              </p>
              {user?.isSuperAdmin ? (
                <button
                  type="button"
                  onClick={() => void enableMarketplace()}
                  disabled={enabling}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {enabling ? <RefreshCw className="h-4 w-4 animate-spin" /> : null}
                  Ligar Marketplace para esta empresa
                </button>
              ) : (
                <p className="mt-1">Para ligar, fale com o suporte da OneMedia.</p>
              )}
            </div>
          </div>
        ) : null}

        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex rounded-xl bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => setTab("profiles")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === "profiles"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-gray-600"
                }`}
              >
                <Store className="h-4 w-4" /> Conteúdo e publicação
              </button>
              <button
                type="button"
                onClick={() => setTab("reports")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === "reports"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-gray-600"
                }`}
              >
                <ShieldAlert className="h-4 w-4" /> Denúncias
              </button>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative min-w-[280px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={
                    tab === "profiles"
                      ? "Buscar ponto, cidade ou slug"
                      : "Buscar denúncia ou ponto"
                  }
                  className="w-full rounded-xl border border-gray-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              {tab === "profiles" ? (
                <select
                  value={profileStatus}
                  onChange={(event) =>
                    setProfileStatus(
                      event.target.value as
                        | MarketplacePointPublicationStatus
                        | "",
                    )
                  }
                  className="rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">Todos os status</option>
                  <option value="DRAFT">Rascunho</option>
                  <option value="PUBLISHED">Publicado</option>
                  <option value="SUSPENDED">Suspenso</option>
                </select>
              ) : (
                <select
                  value={reportStatus}
                  onChange={(event) =>
                    setReportStatus(
                      event.target.value as MarketplaceReportStatus | "",
                    )
                  }
                  className="rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">Todos os status</option>
                  <option value="OPEN">Abertas</option>
                  <option value="REVIEWING">Em análise</option>
                  <option value="RESOLVED">Resolvidas</option>
                  <option value="DISMISSED">Descartadas</option>
                </select>
              )}
              <span className="text-sm text-gray-500">{total} registros</span>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-gray-200 bg-white text-sm text-gray-500">
            <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Carregando…
          </div>
        ) : tab === "profiles" ? (
          profiles.length ? (
            <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
              <section className="space-y-3">
                {profiles.map((item) => {
                  const selected = item.mediaPointId === selectedProfileId;
                  return (
                    <button
                      key={item.mediaPointId}
                      type="button"
                      onClick={() => setSelectedProfileId(item.mediaPointId)}
                      className={`w-full rounded-2xl border bg-white p-4 text-left shadow-sm transition ${
                        selected
                          ? "border-indigo-400 ring-2 ring-indigo-100"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="h-14 w-16 overflow-hidden rounded-lg bg-gray-100">
                          {item.point.mainImageUrl ? (
                            <img
                              src={resolveUploadsUrl(item.point.mainImageUrl)}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-gray-950">
                            {item.point.name}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            {publicationLabels[item.profile?.status || "DRAFT"]}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-1 text-indigo-700">
                              <BarChart3 className="h-3 w-3" />{" "}
                              {item.metrics.popularityScore}
                            </span>
                            {item.metrics.openReports ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-amber-700">
                                <FileWarning className="h-3 w-3" />{" "}
                                {item.metrics.openReports}
                              </span>
                            ) : null}
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 ${
                                item.readiness.isReady
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {item.readiness.isReady ? (
                                <BadgeCheck className="h-3 w-3" />
                              ) : (
                                <AlertTriangle className="h-3 w-3" />
                              )}
                              {item.readiness.isReady ? "Pronto" : "Pendente"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </section>
              {selectedProfile ? (
                <ProfileEditor item={selectedProfile} onSaved={saveProfile} companyEnabled={companyEnabled} />
              ) : null}
            </div>
          ) : (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-gray-500">
              Nenhum ponto encontrado.
            </div>
          )
        ) : reports.length ? (
          <div className="space-y-4">
            {reports.map((report) => (
              <article
                key={report.id}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 gap-4">
                    <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                      {report.point.imageUrl ? (
                        <img
                          src={resolveUploadsUrl(report.point.imageUrl)}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-semibold text-gray-950">
                          {report.point.name}
                        </h2>
                        <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-700">
                          {reportStatusLabels[report.status]}
                        </span>
                        <span className="rounded-full bg-red-50 px-2 py-1 text-xs text-red-700">
                          {reasonLabels[report.reason] || report.reason}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-gray-500">
                        Recebida em {formatDate(report.createdAt)}
                        {report.email ? ` · ${report.email}` : ""}
                      </p>
                      <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">
                        {report.details ||
                          "Nenhum detalhe adicional informado."}
                      </p>
                      {moderationNoteEntries(report).length ? (
                        <div className="mt-3 grid gap-2">
                          {moderationNoteEntries(report).map((entry) => (
                            <div
                              key={entry.label}
                              className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700"
                            >
                              <strong>{entry.label}:</strong>{" "}
                              <span className="whitespace-pre-wrap">
                                {entry.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : report.resolutionNote ? (
                        <div className="mt-3 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
                          <strong>{legacyNoteLabel(report.status)}:</strong>{" "}
                          {report.resolutionNote}
                        </div>
                      ) : null}

                      {report.moderationHistory?.length ? (
                        <details className="mt-3 rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-700">
                          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-gray-800">
                            <History className="h-4 w-4" />
                            Histórico da moderação (
                            {report.moderationHistory.length})
                          </summary>
                          <div className="mt-3 space-y-3 border-t border-gray-200 pt-3">
                            {report.moderationHistory.map((event) => (
                              <div
                                key={event.id}
                                className="border-l-2 border-indigo-200 pl-3"
                              >
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <strong className="text-gray-900">
                                    {moderationHistoryLabels[event.action] ||
                                      event.action}
                                  </strong>
                                  <span className="text-xs text-gray-500">
                                    {formatDate(event.createdAt)}
                                    {event.performedBy?.name
                                      ? ` · ${event.performedBy.name}`
                                      : ""}
                                  </span>
                                </div>
                                {event.note ? (
                                  <p className="mt-1 whitespace-pre-wrap text-gray-700">
                                    {event.note}
                                  </p>
                                ) : (
                                  <p className="mt-1 text-xs text-gray-500">
                                    Sem observação registrada.
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </details>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 lg:max-w-[440px] lg:justify-end">
                    {report.point.slug ? (
                      <a
                        href={`/pontos/${encodeURIComponent(report.point.slug)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        <Eye className="h-4 w-4" /> Ver anúncio
                      </a>
                    ) : null}
                    {report.status === "OPEN" &&
                    report.allowedTransitions?.includes("REVIEWING") ? (
                      <button
                        type="button"
                        disabled={actionId === report.id}
                        onClick={() => openReportAction(report, "START_REVIEW")}
                        className="rounded-xl border border-amber-300 px-3 py-2 text-sm text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                      >
                        Iniciar análise
                      </button>
                    ) : null}
                    {(report.status === "RESOLVED" ||
                      report.status === "DISMISSED") &&
                    report.allowedTransitions?.includes("REVIEWING") ? (
                      <button
                        type="button"
                        disabled={actionId === report.id}
                        onClick={() => openReportAction(report, "REOPEN_REVIEW")}
                        className="inline-flex items-center gap-2 rounded-xl border border-amber-300 px-3 py-2 text-sm text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                      >
                        <RotateCcw className="h-4 w-4" /> Reabrir análise
                      </button>
                    ) : null}
                    {report.allowedTransitions?.includes("RESOLVED") ? (
                      <button
                        type="button"
                        disabled={actionId === report.id}
                        onClick={() => openReportAction(report, "RESOLVE")}
                        className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 px-3 py-2 text-sm text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Resolver
                      </button>
                    ) : null}
                    {report.allowedTransitions?.includes("DISMISSED") ? (
                      <button
                        type="button"
                        disabled={actionId === report.id}
                        onClick={() => openReportAction(report, "DISMISS")}
                        className="rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                      >
                        Descartar
                      </button>
                    ) : null}
                    {report.canSuspendPoint ? (
                      <button
                        type="button"
                        disabled={actionId === report.id}
                        onClick={() => openReportAction(report, "SUSPEND")}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <ShieldAlert className="h-4 w-4" /> Suspender anúncio
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-gray-500">
            Nenhuma denúncia encontrada.
          </div>
        )}

        {totalPages > 1 ? (
          <footer className="flex items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <button
              type="button"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={page <= 1}
              className="rounded-lg border border-gray-300 p-2 disabled:opacity-40"
              aria-label="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm text-gray-600">
              Página {page} de {totalPages}
            </span>
            <button
              type="button"
              onClick={() =>
                setPage((value) => Math.min(totalPages, value + 1))
              }
              disabled={page >= totalPages}
              className="rounded-lg border border-gray-300 p-2 disabled:opacity-40"
              aria-label="Próxima página"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </footer>
        ) : null}
      </div>

      <Dialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) closeReportAction();
        }}
      >
        <DialogContent className="max-w-lg">
          {pendingAction ? (() => {
            const config = moderationActionConfig(pendingAction.action);
            const submitting = actionId === pendingAction.report.id;
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{config.title}</DialogTitle>
                  <DialogDescription>{config.description}</DialogDescription>
                </DialogHeader>

                {config.suspendPoint ? (
                  <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                    <p>
                      O ponto deixará de aparecer no marketplace imediatamente.
                      A denúncia será encerrada como resolvida e a ação ficará no
                      histórico.
                    </p>
                  </div>
                ) : null}

                <label className="block space-y-2 text-sm font-medium text-gray-800">
                  {config.noteLabel}
                  <textarea
                    value={moderationNote}
                    onChange={(event) => setModerationNote(event.target.value)}
                    placeholder={config.placeholder}
                    maxLength={3000}
                    rows={5}
                    disabled={submitting}
                    className="w-full resize-y rounded-xl border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
                  />
                  <span className="block text-right text-xs font-normal text-gray-500">
                    {moderationNote.length}/3000
                  </span>
                </label>

                <DialogFooter>
                  <button
                    type="button"
                    onClick={closeReportAction}
                    disabled={submitting}
                    className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => void submitReportAction()}
                    disabled={
                      submitting || (config.required && !moderationNote.trim())
                    }
                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 ${
                      config.suspendPoint
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-indigo-600 hover:bg-indigo-700"
                    }`}
                  >
                    {submitting ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : null}
                    {config.submitLabel}
                  </button>
                </DialogFooter>
              </>
            );
          })() : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

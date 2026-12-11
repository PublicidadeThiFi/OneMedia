import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Camera,
  Loader2,
  Search,
  Download,
  Upload,
  Landmark,
  MapPin,
  Edit,
  Copy,
  MoreVertical,
  Layers,
  Building2,
  FileText,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Label } from "./ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Switch } from "./ui/switch";
import { MediaPoint, MediaType } from "../types";
import { useMediaPoints } from "../hooks/useMediaPoints";
import { useMediaPointsMeta } from "../hooks/useMediaPointsMeta";
import { useCompany } from "../contexts/CompanyContext";
import { useUploadQueue } from "../contexts/UploadQueueContext";
import apiClient from "../lib/apiClient";
import { resolveUploadsUrl } from "../lib/format";
import { sanitizeMediaPointPayload } from "../lib/inventoryPayload";
import { toast } from "sonner";
import { MediaPointFormDialog } from "./inventory/MediaPointFormDialog";
import { InventoryImportDialog } from "./inventory/InventoryImportDialog";
import { GovernmentDossierDialog } from "./inventory/GovernmentDossierDialog";
import { MediaPointOwnersDialog } from "./inventory/MediaPointOwnersDialog";
import { MediaPointContractsDialog } from "./inventory/MediaPointContractsDialog";
import { MediaUnitsDialog } from "./inventory/MediaUnitsDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { MediaPointImageCarousel } from "./inventory/MediaPointImageCarousel";
import { notifyMediaPointSaved } from "../lib/marketplaceFixes";

const OPEN_POINT_STORAGE_KEY = "ONE_MEDIA_OPEN_INVENTORY_POINT_ID";


type PhotoPointDraftResponse = {
  location: { lat: number; lng: number } | null;
  takenAt: string | null;
  ai: "OK" | "OFF" | "FAILED" | "QUOTA" | "NOT_MEDIA";
  suggestion: {
    type: "OOH" | "DOOH" | null;
    subcategory: string | null;
    environment: string | null;
    illuminated: boolean | null;
    facesVisible: number | null;
    name: string | null;
    description: string | null;
  } | null;
};

export function Inventory() {
  const company = useCompany() as any;
  const refreshPointsUsed = company?.refreshPointsUsed;
  const refreshEntitlements = company?.refreshEntitlements;
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 40;

  useEffect(() => {
    setPage(1);
  }, [searchQuery, typeFilter, cityFilter]);

  const { mediaPoints, total, loading, error, refetch, deleteMediaPointAsset } =
    useMediaPoints({
      search: searchQuery || undefined,
      type: typeFilter === "all" ? undefined : typeFilter,
      city: cityFilter === "all" ? undefined : cityFilter,
      page,
      pageSize,
    });

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((total || 0) / pageSize)),
    [total, pageSize],
  );
  const { enqueuePointUploads, enqueueUnitUploads } = useUploadQueue();

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    const handleUploadsUpdated = () => {
      void refetch();
      void refreshEntitlements?.();
    };

    window.addEventListener(
      "inventory:uploads-updated",
      handleUploadsUpdated as EventListener,
    );
    return () =>
      window.removeEventListener(
        "inventory:uploads-updated",
        handleUploadsUpdated as EventListener,
      );
  }, [refetch, refreshEntitlements]);

  // Dialogs state
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [editingPoint, setEditingPoint] = useState<MediaPoint | null>(null);
  // Ponto por foto: a IA sugere o cadastro e o formulário abre preenchido para revisão.
  const [photoDraft, setPhotoDraft] = useState<{ data: Partial<MediaPoint>; files: File[] } | null>(null);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const startPointFromPhoto = async (file: File) => {
    setReadingPhoto(true);
    let data: Partial<MediaPoint> = {};
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiClient.post<PhotoPointDraftResponse>(
        "/media-point-photo/draft",
        form,
        { headers: { "Content-Type": "multipart/form-data" }, timeout: 90000 },
      );
      const draft = res.data;
      const s = draft?.suggestion;
      if (draft?.ai === "OK" && s) {
        const description = [
          s.description,
          s.illuminated === true ? "Iluminado." : null,
        ]
          .filter(Boolean)
          .join(" ");
        data = {
          ...(s.type ? { type: s.type as MediaType } : {}),
          ...(s.subcategory ? { subcategory: s.subcategory } : {}),
          ...(s.environment ? { environment: s.environment } : {}),
          ...(s.name ? { name: s.name } : {}),
          ...(description ? { description } : {}),
        };
        toast.success(
          "A IA preencheu o cadastro pela foto. Confira tudo antes de salvar.",
        );
      } else if (draft?.ai === "NOT_MEDIA") {
        toast.info(
          "A IA não reconheceu um ponto de mídia na foto. Preencha o cadastro normalmente.",
        );
      } else if (draft?.ai === "QUOTA") {
        toast.info(
          "A cota mensal de Ações com IA acabou. Usei só a localização da foto.",
        );
      } else if (draft?.ai === "FAILED") {
        toast.info("A IA não conseguiu ler a foto agora. Usei só a localização.");
      }
    } catch (err: any) {
      const raw = err?.response?.data?.message;
      toast.error(
        (Array.isArray(raw) ? raw.join(", ") : raw) ||
          "Não consegui ler a foto. Abrindo o cadastro com ela mesmo assim.",
      );
    } finally {
      setReadingPhoto(false);
    }
    setEditingPoint(null);
    setPhotoDraft({ data, files: [file] });
    setIsFormDialogOpen(true);
  };
  const [ownersDialog, setOwnersDialog] = useState<{
    open: boolean;
    point: MediaPoint | null;
  }>({
    open: false,
    point: null,
  });
  const [contractsDialog, setContractsDialog] = useState<{
    open: boolean;
    point: MediaPoint | null;
  }>({
    open: false,
    point: null,
  });
  const [unitsDialog, setUnitsDialog] = useState<{
    open: boolean;
    point: MediaPoint | null;
  }>({
    open: false,
    point: null,
  });
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);
  // Computed values
  const { cities: citiesFromMeta } = useMediaPointsMeta();
  const cities = citiesFromMeta;

  const totalUnits = useMemo(() => {
    return mediaPoints.reduce(
      (sum: number, p: MediaPoint) => sum + (p.units ? p.units.length : 0),
      0,
    );
  }, [mediaPoints]);

  // Server-side filters applied via hook; render current list
  const filteredPoints = mediaPoints;

  // Handlers
  const handleSavePoint = async (
    data: Partial<MediaPoint>,
    _imageFile?: File | null,
    _videoFile?: File | null,
  ) => {
    try {
      const payload = sanitizeMediaPointPayload(data);

      let saved: MediaPoint;
      if (editingPoint?.id) {
        const response = await apiClient.put<MediaPoint>(
          `/media-points/${editingPoint.id}`,
          payload,
        );
        saved = response.data;
      } else {
        const response = await apiClient.post<MediaPoint>(
          "/media-points",
          payload,
        );
        saved = response.data;
      }

      refetch();
      if (saved?.id) notifyMediaPointSaved(saved.id);
      // Mantém o valor de pontos usados sincronizado em Configurações (Sem precisar dar F5)
      await refreshPointsUsed?.();

      // Atualiza consumo/limites (storage/tráfego) se o contexto expuser este método.
      await refreshEntitlements?.();
      return saved;
    } catch (err: any) {
      const rawMessage = err?.response?.data?.message;
      const message = Array.isArray(rawMessage)
        ? rawMessage.join(", ")
        : rawMessage || "Erro ao salvar ponto de mídia";
      toast.error(message);

      // Importante: propaga o erro para o dialog não fechar silenciosamente.
      throw new Error(message);
    }
  };

  // Deep-link da busca global: /app/inventory?mediaPointId=<id> abre o ponto.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mediaPointId = params.get('mediaPointId');
    if (!mediaPointId) return;
    params.delete('mediaPointId');
    const next = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    void apiClient
      .get<MediaPoint>(`/media-points/${mediaPointId}`)
      .then((res) => {
        if (res.data?.id) {
          setEditingPoint(res.data);
          setIsFormDialogOpen(true);
        }
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEditPoint = async (point: MediaPoint) => {
    setEditingPoint(point);
    setIsFormDialogOpen(true);

    try {
      const res = await apiClient.get<MediaPoint>(`/media-points/${point.id}`);
      setEditingPoint((current) =>
        current?.id === point.id
          ? ({ ...current, ...res.data } as MediaPoint)
          : current,
      );
    } catch {
      // mantém snapshot já aberto
    }
  };

  // Deep-link: /app/inventory?pointId=... ou intenção salva em sessionStorage
  useEffect(() => {
    let cancelled = false;

    const readPendingPointId = () => {
      const params = new URLSearchParams(window.location.search);
      const queryPointId = params.get("pointId");
      if (queryPointId) return queryPointId;
      try {
        return window.sessionStorage.getItem(OPEN_POINT_STORAGE_KEY);
      } catch {
        return null;
      }
    };

    const clearPendingPointId = () => {
      const params = new URLSearchParams(window.location.search);
      if (params.has("pointId")) {
        params.delete("pointId");
        params.delete("open");
        const next = params.toString();
        const url = `${window.location.pathname}${next ? `?${next}` : ""}`;
        window.history.replaceState({}, "", url);
      }
      try {
        window.sessionStorage.removeItem(OPEN_POINT_STORAGE_KEY);
      } catch {
        // ignore session storage failures
      }
    };

    const maybeOpenPointFromIntent = async () => {
      const pointId = readPendingPointId();
      if (!pointId) return;
      // ?open=units abre as faces do ponto (guia de pendências do Marketplace).
      const openUnits = new URLSearchParams(window.location.search).get("open") === "units";

      try {
        const res = await apiClient.get<MediaPoint>(`/media-points/${pointId}`);
        if (cancelled) return;
        if (openUnits) setUnitsDialog({ open: true, point: res.data });
        else await handleEditPoint(res.data);
      } catch (_err: any) {
        if (!cancelled)
          toast.error("Não foi possível abrir este ponto no inventário.");
      } finally {
        clearPendingPointId();
      }
    };

    void maybeOpenPointFromIntent();

    const handleNavigation = () => {
      void maybeOpenPointFromIntent();
    };

    window.addEventListener("popstate", handleNavigation);
    window.addEventListener("onemedia:navigate", handleNavigation);
    window.addEventListener(
      "inventory:open-point",
      handleNavigation as EventListener,
    );

    return () => {
      cancelled = true;
      window.removeEventListener("popstate", handleNavigation);
      window.removeEventListener("onemedia:navigate", handleNavigation);
      window.removeEventListener(
        "inventory:open-point",
        handleNavigation as EventListener,
      );
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDuplicatePoint = async (point: MediaPoint) => {
    try {
      let response;
      try {
        // Copia o ponto com faces/telas e proprietários (sem fotos e contratos).
        response = await apiClient.post<MediaPoint>(
          `/media-points/${point.id}/duplicate`,
        );
      } catch (err: any) {
        const routeMissing =
          err?.response?.status === 404 &&
          String(err?.response?.data?.message ?? "").startsWith("Cannot POST");
        if (!routeMissing) throw err;
        // Servidor ainda sem a rota nova: copia só os dados do ponto.
        const payload: Partial<MediaPoint> = sanitizeMediaPointPayload(point);
        payload.name = `${point.name} (cópia)`;
        response = await apiClient.post<MediaPoint>("/media-points", payload);
      }
      toast.success(
        "Ponto duplicado. Confira o endereço e a localização da cópia e envie as fotos.",
      );
      refetch();
      await refreshPointsUsed();
      return response.data;
    } catch (err: any) {
      const message = err?.response?.data?.message || "Erro ao duplicar ponto";
      toast.error(message);
    }
  };

  const handleToggleMediaKit = async (pointId: string, newValue: boolean) => {
    try {
      await apiClient.put<MediaPoint>(`/media-points/${pointId}`, {
        showInMediaKit: newValue,
      });
      refetch();
    } catch (err: any) {
      const message =
        err?.response?.data?.message || "Erro ao atualizar mídia kit";
      toast.error(message);
    }
  };

  const handleDeleteMediaPoint = async (id: string) => {
    if (!confirm("Deseja realmente excluir este ponto de mídia?")) return;
    try {
      await apiClient.delete(`/media-points/${id}`);
      toast.success("Ponto de mídia excluído!");
      refetch();
      await refreshPointsUsed();
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Erro ao excluir ponto de mídia";
      toast.error(message);
    }
  };

  const handleExportInventory = () => {
    // TODO: Implementar exportação real para CSV/XLSX
    const csvContent = [
      [
        "ID",
        "Nome",
        "Tipo",
        "Subcategoria",
        "Cidade",
        "Estado",
        "Impactos/Dia",
        "Preço Mensal",
        "Mídia Kit",
      ].join(","),
      ...mediaPoints.map((p) =>
        [
          p.id,
          p.name,
          p.type,
          p.subcategory || "",
          p.addressCity || "",
          p.addressState || "",
          p.dailyImpressions || 0,
          p.basePriceMonth || 0,
          p.showInMediaKit ? "Sim" : "Não",
        ].join(","),
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `inventario_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
  };

  const getUnitStats = (point: MediaPoint) => {
    const units = point.units || [];
    const activeUnits = units.filter((u) => u.isActive);
    return {
      total: units.length,
      active: activeUnits.length,
    };
  };

  return (
    <div className="p-8">
      {loading && <div>Carregando inventário...</div>}
      {!loading && error && <div>Erro ao carregar inventário.</div>}
      <div
        className="flex items-center justify-between mb-8"
        data-tour="inventory-overview"
      >
        <div>
          <h1 className="text-gray-900 mb-2">Inventário</h1>
          <p className="text-gray-600">
            Gerencie pontos de mídia (MediaPoint) e unidades (MediaUnit)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void startPointFromPhoto(file);
            }}
          />
          <Button
            variant="outline"
            className="gap-2"
            disabled={readingPhoto}
            title="Tire ou escolha uma foto do ponto: a localização e o tipo de mídia são preenchidos para você revisar."
            onClick={() => photoInputRef.current?.click()}
          >
            {readingPhoto ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Camera className="w-4 h-4" />
            )}
            {readingPhoto ? "Lendo a foto..." : "Ponto por foto"}
          </Button>
          <Button
            className="gap-2"
            data-tour="inventory-create"
            onClick={() => {
              setEditingPoint(null);
              setPhotoDraft(null);
              setIsFormDialogOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Novo Ponto
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div
        className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6"
        data-tour="inventory-commercial-usage"
      >
        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardContent className="pt-6">
            <p className="text-gray-600 text-sm mb-1">Total de Pontos</p>
            {/* Usa o total do backend (paginação), evitando travar em 50 quando pageSize=50 */}
            <p className="text-gray-900">{total}</p>
          </CardContent>
        </Card>
        <Card
          className="cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => setTypeFilter(MediaType.OOH)}
        >
          <CardContent className="pt-6">
            <p className="text-gray-600 text-sm mb-1">Pontos OOH</p>
            <p className="text-gray-900">
              {mediaPoints.filter((p) => p.type === MediaType.OOH).length}
            </p>
          </CardContent>
        </Card>
        <Card
          className="cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => setTypeFilter(MediaType.DOOH)}
        >
          <CardContent className="pt-6">
            <p className="text-gray-600 text-sm mb-1">Pontos DOOH</p>
            <p className="text-gray-900">
              {mediaPoints.filter((p) => p.type === MediaType.DOOH).length}
            </p>
          </CardContent>
        </Card>
        <Card
          className="cursor-pointer hover:shadow-lg transition-shadow"
          data-tour="inventory-faces"
        >
          <CardContent className="pt-6">
            <p className="text-gray-600 text-sm mb-1">Unidades (Faces/Telas)</p>
            <p className="text-gray-900">{totalUnits}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Actions */}
      <Card className="mb-6" data-tour="inventory-filters">
        <CardContent className="pt-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Buscar por nome, cidade, bairro ou subcategoria..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <Select
              value={typeFilter}
              onValueChange={(value: string) => setTypeFilter(value)}
            >
              <SelectTrigger className="w-full lg:w-40">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value={MediaType.OOH}>OOH</SelectItem>
                <SelectItem value={MediaType.DOOH}>DOOH</SelectItem>
              </SelectContent>
            </Select>

            {cities.length > 0 && (
              <Select
                value={cityFilter}
                onValueChange={(value: string) => setCityFilter(value)}
              >
                <SelectTrigger className="w-full lg:w-48">
                  <SelectValue placeholder="Cidade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as cidades</SelectItem>
                  {cities.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Button
              variant="outline"
              className="gap-2"
              onClick={() => setImportDialogOpen(true)}
            >
              <Upload className="w-4 h-4" />
              Importar
            </Button>

            <Button
              variant="outline"
              className="gap-2"
              onClick={handleExportInventory}
            >
              <Download className="w-4 h-4" />
              Exportar
            </Button>

            <Button
              variant="outline"
              className="gap-2"
              onClick={() => setDossierOpen(true)}
            >
              <Landmark className="w-4 h-4" />
              Dossiê para governo
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results count */}
      {searchQuery || typeFilter !== "all" || cityFilter !== "all" ? (
        <div className="mb-4">
          <p className="text-sm text-gray-600">
            {total} {total === 1 ? "ponto encontrado" : "pontos encontrados"}
          </p>
        </div>
      ) : null}

      {/* Media Points Grid */}
      <div
        className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6"
        data-tour="inventory-list"
      >
        {filteredPoints.map((point: MediaPoint) => {
          const unitStats = getUnitStats(point);
          const unitLabel = point.type === MediaType.OOH ? "Faces" : "Telas";

          return (
            <Card
              key={point.id}
              className="hover:shadow-lg transition-shadow"
              data-tour="inventory-details"
            >
              <div className="aspect-video bg-gray-100 relative overflow-hidden rounded-t-xl">
                <MediaPointImageCarousel
                  point={point}
                  normalizeUploadsUrl={resolveUploadsUrl}
                  fallbackSrc="https://images.unsplash.com/photo-1541888946425-d81bb19240f5?w=800"
                />
                <Badge className="absolute top-3 left-3 bg-indigo-500">
                  {point.type}
                </Badge>
                {point.subcategory && (
                  <Badge
                    variant="outline"
                    className="absolute top-3 right-3 bg-white"
                  >
                    {point.subcategory}
                  </Badge>
                )}
              </div>

              <CardContent className="pt-4">
                <h3 className="text-gray-900 mb-3">{point.name}</h3>

                <div className="space-y-2 mb-4">
                  {point.addressCity && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <MapPin className="w-4 h-4" />
                      <span>
                        {point.addressDistrict && `${point.addressDistrict}, `}
                        {point.addressCity}
                        {point.addressState && ` - ${point.addressState}`}
                      </span>
                    </div>
                  )}

                  {point.units && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">{unitLabel}</span>
                      <span className="text-gray-900">
                        {unitStats.active} / {unitStats.total} ativas
                      </span>
                    </div>
                  )}

                  {point.dailyImpressions && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Impactos/dia</span>
                      <span className="text-gray-900">
                        {(point.dailyImpressions / 1000).toFixed(0)}k
                      </span>
                    </div>
                  )}

                  {point.basePriceMonth && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Preço base</span>
                      <span className="text-gray-900">
                        R$ {point.basePriceMonth.toLocaleString("pt-BR")}
                      </span>
                    </div>
                  )}

                  {point.environment && (
                    <Badge variant="outline" className="text-xs">
                      {point.environment}
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={point.showInMediaKit}
                      onCheckedChange={(checked: boolean) =>
                        handleToggleMediaKit(point.id, checked)
                      }
                    />
                    <span className="text-sm text-gray-600">Mídia Kit</span>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground h-8 w-8"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEditPoint(point)}>
                        <Edit className="w-4 h-4 mr-2" />
                        Editar ponto
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setUnitsDialog({ open: true, point })}
                      >
                        <Layers className="w-4 h-4 mr-2" />
                        Gerenciar unidades ({unitLabel.toLowerCase()})
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setOwnersDialog({ open: true, point })}
                      >
                        <Building2 className="w-4 h-4 mr-2" />
                        Proprietários / Empresas vinculadas
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          setContractsDialog({ open: true, point })
                        }
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        Contratos do ponto
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleDuplicatePoint(point)}
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Duplicar ponto
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleDeleteMediaPoint(point.id)}
                      >
                        <X className="w-4 h-4 mr-2" />
                        Excluir ponto
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {totalPages > 1 && filteredPoints.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-6">
          <p className="text-sm text-gray-600">
            Página {page} de {totalPages} • Mostrando {filteredPoints.length} de{" "}
            {total}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Anterior
            </Button>

            {(() => {
              const items: Array<number | "..."> = [];
              if (totalPages <= 7) {
                for (let i = 1; i <= totalPages; i++) items.push(i);
              } else {
                items.push(1);
                if (page > 3) items.push("...");
                const start = Math.max(2, page - 1);
                const end = Math.min(totalPages - 1, page + 1);
                for (let i = start; i <= end; i++) items.push(i);
                if (page < totalPages - 2) items.push("...");
                items.push(totalPages);
              }

              return items.map((it, idx) => {
                if (it === "...") {
                  return (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-2 text-gray-500"
                    >
                      …
                    </span>
                  );
                }
                const n = it as number;
                return (
                  <Button
                    key={n}
                    variant={n === page ? "default" : "outline"}
                    size="sm"
                    onClick={() => setPage(n)}
                  >
                    {n}
                  </Button>
                );
              });
            })()}

            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}

      {filteredPoints.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500 mb-4">
              Nenhum ponto encontrado com os filtros selecionados
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setSearchQuery("");
                setTypeFilter("all");
                setCityFilter("all");
              }}
            >
              Limpar Filtros
            </Button>
          </CardContent>
        </Card>
      )}
      {/* Dialogs */}
      <MediaPointFormDialog
        open={isFormDialogOpen}
        onOpenChange={(open) => {
          setIsFormDialogOpen(open);
          if (!open) {
            setEditingPoint(null);
            setPhotoDraft(null);
          }
        }}
        mediaPoint={editingPoint}
        initialData={editingPoint ? null : photoDraft?.data ?? null}
        initialImageFiles={editingPoint ? null : photoDraft?.files ?? null}
        onSave={handleSavePoint}
        onDeleteAsset={deleteMediaPointAsset}
        onEnqueueUploads={enqueuePointUploads}
      />

      {ownersDialog.point && (
        <MediaPointOwnersDialog
          open={ownersDialog.open}
          onOpenChange={(open) =>
            setOwnersDialog({ open, point: open ? ownersDialog.point : null })
          }
          mediaPointId={ownersDialog.point.id}
          mediaPointName={ownersDialog.point.name}
        />
      )}

      {contractsDialog.point && (
        <MediaPointContractsDialog
          open={contractsDialog.open}
          onOpenChange={(open) =>
            setContractsDialog({
              open,
              point: open ? contractsDialog.point : null,
            })
          }
          mediaPointId={contractsDialog.point.id}
          mediaPointName={contractsDialog.point.name}
        />
      )}

      {unitsDialog.point && (
        <MediaUnitsDialog
          open={unitsDialog.open}
          onOpenChange={(open) =>
            setUnitsDialog({ open, point: open ? unitsDialog.point : null })
          }
          mediaPointId={unitsDialog.point.id}
          mediaPointName={unitsDialog.point.name}
          mediaPointType={unitsDialog.point.type}
          mediaPoint={unitsDialog.point}
          onChanged={refetch}
          onEnqueueUploads={enqueueUnitUploads}
        />
      )}

      <GovernmentDossierDialog open={dossierOpen} onOpenChange={setDossierOpen} />

      <InventoryImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        onImported={async () => {
          setPage(1);
          refetch();
          await refreshPointsUsed();
        }}
      />
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, MapPin, Upload } from "lucide-react";
import { toast } from "sonner";
import apiClient from "../../lib/apiClient";
import { forwardGeocodeOSM, lookupCep, type GeocodePrecision } from "../../lib/geocode";
import { MediaType } from "../../types";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Checkbox } from "../ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { FileDropZone } from '../ui/file-dropzone';
import { useOptionalProductAccess } from '../../contexts/ProductAccessContext';

/**
 * Onda 1: importador de pontos por planilha com prévia.
 * 1) envia a planilha e recebe a prévia (nada é gravado);
 * 2) localiza no mapa os pontos que vieram só com endereço;
 * 3) confirma e grava pontos e faces de uma vez.
 * Se o servidor ainda não tiver a prévia (404), usa o importador antigo.
 */

type PlanFace = {
  label: string;
  unitType: "FACE" | "SCREEN";
  [k: string]: unknown;
};

type PlanPoint = {
  key: string;
  rows: number[];
  name: string;
  type: "OOH" | "DOOH";
  addressStreet?: string;
  addressNumber?: string;
  addressDistrict?: string;
  addressCity: string;
  addressState: string;
  addressZipcode?: string;
  latitude: number | null;
  longitude: number | null;
  faces: PlanFace[];
  defaultFace: boolean;
  alreadyExists: boolean;
  locatedBy?: string;
  [k: string]: unknown;
};

type RowIssue = { row: number; message: string };

type Preview = {
  points: PlanPoint[];
  errors: RowIssue[];
  warnings: RowIssue[];
  totals: { points: number; faces: number; withoutCoordinates: number; rows: number };
  fileName: string | null;
  limit: { pointsLimit: number | null; used: number };
};

type LocateState = "pending" | "located" | "approximate" | "notFound";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported?: () => void | Promise<void>;
}

const PRECISION_LABEL: Record<GeocodePrecision, string> = {
  number: "pelo número",
  street: "pela rua",
  district: "pelo bairro (aproximado)",
  city: "pelo centro da cidade (aproximado)",
};

export function InventoryImportDialog({ open, onOpenChange, onImported }: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importType, setImportType] = useState<MediaType>(MediaType.OOH);
  const productAccess = useOptionalProductAccess();
  const canUseDooh = !productAccess?.snapshot || productAccess.hasModule('DOOH');
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx");
  const [isBusy, setIsBusy] = useState(false);
  const [legacyErrors, setLegacyErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [locate, setLocate] = useState<Record<string, LocateState>>({});
  const [locating, setLocating] = useState<{ done: number; total: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const reset = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSelectedFile(null);
    setLegacyErrors([]);
    setIsBusy(false);
    setImportType(MediaType.OOH);
    setFormat("xlsx");
    setPreview(null);
    setSelected({});
    setLocate({});
    setLocating(null);
  };

  useEffect(() => {
    if (!open) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const downloadTemplate = async () => {
    try {
      setIsBusy(true);
      const res = await apiClient.get<Blob>("/media-points/import-template", {
        params: { type: importType, format },
        responseType: "blob",
      });
      const blobUrl = window.URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `template_inventario_${String(importType).toLowerCase()}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
      toast.success("Modelo baixado!");
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || "Erro ao baixar modelo");
    } finally {
      setIsBusy(false);
    }
  };

  const validateFile = (): boolean => {
    if (!selectedFile) {
      toast.error("Selecione um arquivo .xlsx ou .csv");
      return false;
    }
    const name = selectedFile.name.toLowerCase();
    if (!name.endsWith(".csv") && !name.endsWith(".xlsx")) {
      toast.error("Formato inválido. Envie um arquivo .xlsx ou .csv");
      return false;
    }
    if (selectedFile.size > 10 * 1024 * 1024) {
      toast.error("Arquivo muito grande (máx. 10MB).");
      return false;
    }
    return true;
  };

  const legacyImport = async () => {
    const form = new FormData();
    form.append("file", selectedFile as File);
    try {
      const res = await apiClient.post<{ created: number }>("/media-points/import", form, {
        params: { defaultType: importType },
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success(`Importação concluída! ${res.data?.created ?? 0} ponto(s) criado(s).`);
      await onImported?.();
      onOpenChange(false);
    } catch (e: any) {
      const data = e?.response?.data;
      setLegacyErrors(Array.isArray(data?.errors) ? data.errors.map((x: any) => String(x)) : []);
      const msg = data?.message || e?.message || "Erro ao importar";
      toast.error(typeof msg === "string" ? msg : "Erro ao importar");
    }
  };

  const handlePreview = async () => {
    if (!validateFile()) return;
    setIsBusy(true);
    setLegacyErrors([]);
    try {
      const form = new FormData();
      form.append("file", selectedFile as File);
      const res = await apiClient.post<Preview>("/media-points/import/preview", form, {
        params: { defaultType: importType },
        headers: { "Content-Type": "multipart/form-data" },
      });
      const data = res.data;
      setPreview(data);
      const sel: Record<string, boolean> = {};
      const loc: Record<string, LocateState> = {};
      for (const p of data.points) {
        sel[p.key] = !p.alreadyExists;
        if (p.latitude === null) loc[p.key] = "pending";
      }
      setSelected(sel);
      setLocate(loc);
    } catch (e: any) {
      if (e?.response?.status === 404) {
        await legacyImport();
        return;
      }
      const msg = e?.response?.data?.message || e?.message || "Erro ao ler a planilha";
      toast.error(typeof msg === "string" ? msg : "Erro ao ler a planilha");
    } finally {
      setIsBusy(false);
    }
  };

  const pendingKeys = useMemo(
    () =>
      (preview?.points ?? [])
        .filter((p) => p.latitude === null && locate[p.key] === "pending")
        .map((p) => p.key),
    [preview, locate],
  );

  const handleLocate = async () => {
    if (!preview || pendingKeys.length === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setLocating({ done: 0, total: pendingKeys.length });
    const points = [...preview.points];
    let done = 0;
    try {
      for (const key of pendingKeys) {
        const idx = points.findIndex((p) => p.key === key);
        const p = points[idx];
        let address = {
          addressStreet: p.addressStreet,
          addressNumber: p.addressNumber,
          addressDistrict: p.addressDistrict,
          addressCity: p.addressCity,
          addressState: p.addressState,
        };
        if (!address.addressStreet && p.addressZipcode) {
          const cep = await lookupCep(p.addressZipcode, controller.signal).catch(() => null);
          if (cep) {
            address = {
              ...address,
              addressStreet: cep.addressStreet ?? address.addressStreet,
              addressDistrict: address.addressDistrict ?? cep.addressDistrict,
            };
          }
        }
        const hit = await forwardGeocodeOSM(address, controller.signal).catch((err) => {
          if (err?.name === "AbortError") throw err;
          return null;
        });
        if (hit) {
          points[idx] = {
            ...p,
            latitude: hit.lat,
            longitude: hit.lng,
            locatedBy: hit.precision,
          };
        }
        const state: LocateState = !hit
          ? "notFound"
          : hit.precision === "number" || hit.precision === "street"
            ? "located"
            : "approximate";
        setLocate((prev) => ({ ...prev, [key]: state }));
        setPreview((prev) => (prev ? { ...prev, points: [...points] } : prev));
        done += 1;
        setLocating({ done, total: pendingKeys.length });
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") toast.error("Erro ao localizar endereços");
    } finally {
      abortRef.current = null;
      setLocating(null);
    }
  };

  const ready = (preview?.points ?? []).filter(
    (p) => selected[p.key] && p.latitude !== null && p.longitude !== null,
  );
  const readyFaces = ready.reduce((s, p) => s + p.faces.length, 0);
  const limit = preview?.limit;
  const overLimit =
    limit?.pointsLimit !== null &&
    limit?.pointsLimit !== undefined &&
    limit.used + ready.length > limit.pointsLimit;

  const handleConfirm = async () => {
    if (!preview || ready.length === 0) return;
    setIsBusy(true);
    try {
      const res = await apiClient.post<{ created: number; faces: number }>(
        "/media-points/import/confirm",
        { fileName: preview.fileName ?? undefined, points: ready },
      );
      toast.success(
        `Importação concluída! ${res.data.created} ponto(s) e ${res.data.faces} face(s) criados.`,
      );
      await onImported?.();
      onOpenChange(false);
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || "Erro ao importar";
      toast.error(Array.isArray(msg) ? msg.join("; ") : String(msg));
    } finally {
      setIsBusy(false);
    }
  };

  const statusOf = (p: PlanPoint) => {
    if (p.latitude !== null && !p.locatedBy) return { text: "Com coordenadas", cls: "text-green-700" };
    const st = locate[p.key];
    if (st === "located" || st === "approximate") {
      const label = PRECISION_LABEL[(p.locatedBy as GeocodePrecision) ?? "street"];
      return {
        text: `Localizado ${label}`,
        cls: st === "located" ? "text-green-700" : "text-amber-700",
      };
    }
    if (st === "notFound") return { text: "Endereço não encontrado", cls: "text-red-600" };
    return { text: "Falta localizar no mapa", cls: "text-amber-700" };
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={preview ? "sm:max-w-4xl" : undefined}>
        <DialogHeader icon={Upload} iconTone="blue">
          <DialogTitle>Importar Inventário</DialogTitle>
          <DialogDescription>
            {preview
              ? "Confira o que foi lido da planilha antes de importar. Nada foi gravado ainda."
              : "Envie a planilha e revise os pontos antes de confirmar a importação."}
          </DialogDescription>
        </DialogHeader>

        {!preview ? (
          <div className="space-y-4">
            <div className="p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-900 mb-2">📋 Importação em lote</p>
              <p className="text-sm text-blue-700">
                Excel (.xlsx) ou CSV (.csv). Uma linha por face: linhas com o mesmo nome de
                ponto, cidade e UF viram um ponto só. Sem latitude e longitude, o sistema
                localiza pelo endereço. Fotos são enviadas depois, no próprio ponto.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Tipo do modelo</Label>
                <Select value={importType} onValueChange={(v: string) => setImportType(v as MediaType)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={MediaType.OOH}>OOH</SelectItem>
                    {canUseDooh && <SelectItem value={MediaType.DOOH}>DOOH</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Formato</Label>
                <Select value={format} onValueChange={(v: string) => setFormat(v as "xlsx" | "csv")}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="xlsx">Excel (.xlsx)</SelectItem>
                    <SelectItem value="csv">CSV (.csv)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button variant="outline" className="w-full" onClick={downloadTemplate} disabled={isBusy}>
              <Download className="w-4 h-4 mr-2" />
              Baixar modelo {importType} ({format.toUpperCase()})
            </Button>

            <FileDropZone label="Solte a planilha aqui">
              <div className="space-y-2">
                <Label>Selecione o arquivo</Label>
                <Input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  disabled={isBusy}
                />
              </div>
            </FileDropZone>

            <div className="p-3 bg-gray-50 rounded text-xs text-gray-600 space-y-2">
              <p>
                <strong>Obrigatórias:</strong> nome do ponto, cidade, UF e, para localizar,
                latitude e longitude <em>ou</em> rua/CEP.
              </p>
              <p>
                <strong>Faces (opcional):</strong> face, orientação (fluxo/contra fluxo),
                largura, altura, preço mensal/semanal/diário da face. Sem coluna de face, cada
                ponto ganha a &quot;Face 1&quot; (ou &quot;Tela 1&quot; no DOOH).
              </p>
              <p>
                <strong>Outras:</strong> tipo (OOH/DOOH), número, bairro, subcategoria,
                descrição, impactos por dia, ambiente, classes sociais, preços base e custos de
                produção (OOH). Aceita nomes em português e valores como &quot;R$ 3.500,00&quot;.
              </p>
            </div>

            {legacyErrors.length > 0 && (
              <div className="p-3 bg-red-50 rounded text-xs text-red-700">
                <p className="font-semibold mb-2">Erros encontrados:</p>
                <ul className="list-disc ml-5 space-y-1 max-h-40 overflow-auto">
                  {legacyErrors.slice(0, 50).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isBusy}>
                Cancelar
              </Button>
              <Button onClick={handlePreview} disabled={!selectedFile || isBusy}>
                <Upload className="w-4 h-4 mr-2" />
                {isBusy ? "Lendo planilha…" : "Ver prévia"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-3 text-center">
              <div className="p-3 bg-gray-50 rounded">
                <p className="text-2xl font-semibold text-gray-900">{preview.totals.points}</p>
                <p className="text-xs text-gray-600">pontos</p>
              </div>
              <div className="p-3 bg-gray-50 rounded">
                <p className="text-2xl font-semibold text-gray-900">{preview.totals.faces}</p>
                <p className="text-xs text-gray-600">faces</p>
              </div>
              <div className="p-3 bg-gray-50 rounded">
                <p className="text-2xl font-semibold text-amber-700">{pendingKeys.length}</p>
                <p className="text-xs text-gray-600">falta localizar</p>
              </div>
              <div className="p-3 bg-gray-50 rounded">
                <p className="text-2xl font-semibold text-red-600">{preview.errors.length}</p>
                <p className="text-xs text-gray-600">linhas com erro</p>
              </div>
            </div>

            {pendingKeys.length > 0 && (
              <div className="p-3 bg-amber-50 rounded flex items-center justify-between gap-3">
                <p className="text-sm text-amber-900">
                  {locating
                    ? `Localizando ${locating.done + 1} de ${locating.total}… (cerca de 1 por segundo)`
                    : `${pendingKeys.length} ponto(s) vieram sem coordenadas. O sistema procura pelo endereço; confira os aproximados depois no mapa.`}
                </p>
                <Button size="sm" onClick={handleLocate} disabled={!!locating || isBusy}>
                  <MapPin className="w-4 h-4 mr-2" />
                  Localizar endereços no mapa
                </Button>
              </div>
            )}

            <div className="border rounded max-h-80 overflow-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-600 sticky top-0">
                  <tr>
                    <th className="p-2 text-left">Importar</th>
                    <th className="p-2 text-left">Ponto</th>
                    <th className="p-2 text-left">Cidade</th>
                    <th className="p-2 text-left">Faces</th>
                    <th className="p-2 text-left">Localização</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.points.map((p) => {
                    const st = statusOf(p);
                    return (
                      <tr key={p.key} className="border-t">
                        <td className="p-2">
                          <Checkbox
                            checked={!!selected[p.key]}
                            onCheckedChange={(v) =>
                              setSelected((prev) => ({ ...prev, [p.key]: v === true }))
                            }
                            aria-label={`Importar ${p.name}`}
                          />
                        </td>
                        <td className="p-2">
                          <p className="font-medium text-gray-900">{p.name}</p>
                          <p className="text-xs text-gray-500">
                            {[p.addressStreet, p.addressNumber, p.addressDistrict]
                              .filter(Boolean)
                              .join(", ") || "—"}
                            {p.alreadyExists && (
                              <span className="ml-2 text-amber-700">
                                Já existe um ponto com esse nome
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="p-2 text-gray-700">
                          {p.addressCity}/{p.addressState}
                        </td>
                        <td className="p-2 text-gray-700">
                          {p.defaultFace ? `${p.faces[0]?.label} (criada)` : p.faces.map((f) => f.label).join(", ")}
                        </td>
                        <td className={`p-2 text-xs ${st.cls}`}>{st.text}</td>
                      </tr>
                    );
                  })}
                  {preview.points.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-gray-500">
                        Nenhum ponto válido na planilha.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {(preview.errors.length > 0 || preview.warnings.length > 0) && (
              <div className="p-3 bg-red-50 rounded text-xs text-red-700 max-h-40 overflow-auto">
                {preview.errors.length > 0 && (
                  <>
                    <p className="font-semibold mb-1">Linhas que não serão importadas:</p>
                    <ul className="list-disc ml-5 space-y-1 mb-2">
                      {preview.errors.slice(0, 50).map((e, i) => (
                        <li key={`e${i}`}>
                          Linha {e.row}: {e.message}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {preview.warnings.length > 0 && (
                  <>
                    <p className="font-semibold mb-1 text-amber-800">Avisos:</p>
                    <ul className="list-disc ml-5 space-y-1 text-amber-800">
                      {preview.warnings.slice(0, 50).map((w, i) => (
                        <li key={`w${i}`}>
                          Linha {w.row}: {w.message}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}

            {overLimit && limit && (
              <p className="text-sm text-red-600">
                O plano permite {limit.pointsLimit} pontos e já há {limit.used}. Desmarque alguns
                pontos ou faça upgrade do plano.
              </p>
            )}

            <div className="flex items-center justify-between gap-3 pt-4 border-t">
              <Button variant="outline" onClick={() => setPreview(null)} disabled={isBusy || !!locating}>
                Trocar arquivo
              </Button>
              <div className="flex items-center gap-3">
                <p className="text-xs text-gray-500">
                  Pontos sem localização ficam de fora; dá para cadastrá-los depois.
                </p>
                <Button
                  onClick={handleConfirm}
                  disabled={isBusy || !!locating || ready.length === 0 || overLimit}
                >
                  {isBusy
                    ? "Importando…"
                    : `Importar ${ready.length} ponto(s) e ${readyFaces} face(s)`}
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

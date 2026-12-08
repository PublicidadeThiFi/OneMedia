import { useEffect, useState } from 'react';
import { FileText, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';

/**
 * F0: modelos de e-mail que a empresa envia aos clientes (hoje: envio da
 * proposta). Administrativo e comercial editam; some para quem não pode
 * ou se o servidor ainda não tiver a rota.
 */
type Placeholder = { key: string; label: string; sample: string };
type TemplateView = {
  key: string;
  label: string;
  description: string;
  subject: string;
  body: string;
  custom: boolean;
  defaultSubject: string;
  defaultBody: string;
  placeholders: Placeholder[];
};
type Preview = { subject: string; html: string };

function errorMessage(error: unknown): string {
  const data = (error as { response?: { data?: { message?: unknown } } })?.response?.data;
  const msg = Array.isArray(data?.message) ? data?.message[0] : data?.message;
  return typeof msg === 'string' && msg ? msg : 'Não foi possível salvar. Tente de novo.';
}

export function MessageTemplatesCard() {
  const [templates, setTemplates] = useState<TemplateView[] | null>(null);
  const [selected, setSelected] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<'save' | 'reset' | 'preview' | null>(null);

  const current = templates?.find((t) => t.key === selected) ?? null;
  const dirty = Boolean(current && (subject !== current.subject || body !== current.body));

  const load = (tpl: TemplateView) => {
    setSelected(tpl.key);
    setSubject(tpl.subject);
    setBody(tpl.body);
    setPreview(null);
  };

  useEffect(() => {
    let alive = true;
    apiClient
      .get<TemplateView[]>('/message-templates')
      .then((res) => {
        if (!alive || !Array.isArray(res.data) || res.data.length === 0) return;
        setTemplates(res.data);
        load(res.data[0]);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!templates || !current) return null;

  const replaceTemplate = (next: TemplateView) => {
    setTemplates(templates.map((t) => (t.key === next.key ? next : t)));
    load(next);
  };

  const save = async () => {
    setBusy('save');
    try {
      const res = await apiClient.put<TemplateView>(`/message-templates/${current.key}`, { subject, body });
      replaceTemplate(res.data);
      toast.success('Modelo salvo. Os próximos envios já usam este texto.');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    setBusy('reset');
    try {
      const res = await apiClient.delete<TemplateView>(`/message-templates/${current.key}`);
      replaceTemplate(res.data);
      toast.success('Voltou para o texto padrão.');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const showPreview = async () => {
    setBusy('preview');
    try {
      const res = await apiClient.post<Preview>(`/message-templates/${current.key}/preview`, { subject, body });
      setPreview(res.data);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const insertField = (key: string) => setBody((text) => `${text}{${key}}`);

  return (
    <Card className="border-gray-200" data-testid="message-templates-card">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium">Modelos de e-mail para clientes</span>
        </div>

        {templates.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {templates.map((t) => (
              <Button key={t.key} size="sm" variant={t.key === selected ? 'default' : 'outline'} onClick={() => load(t)}>
                {t.label}
              </Button>
            ))}
          </div>
        )}

        <div>
          <div className="text-sm text-gray-800">{current.label}</div>
          <div className="text-xs text-gray-500">{current.description}</div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="tpl-subject">Assunto</Label>
          <Input id="tpl-subject" value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tpl-body">Texto (deixe uma linha em branco entre parágrafos)</Label>
          <Textarea id="tpl-body" value={body} rows={7} maxLength={3000} onChange={(e) => setBody(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {current.placeholders.map((p) => (
              <button
                key={p.key}
                type="button"
                className="text-xs rounded border border-gray-200 bg-gray-50 px-2 py-1 text-gray-700 hover:bg-gray-100"
                title={`Ex.: ${p.sample}`}
                onClick={() => insertField(p.key)}
              >
                {`{${p.key}}`} · {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void save()} disabled={!dirty || busy !== null}>
            {busy === 'save' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Salvar modelo
          </Button>
          <Button variant="outline" onClick={() => void showPreview()} disabled={busy !== null}>
            {busy === 'preview' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Ver prévia
          </Button>
          {current.custom && (
            <Button variant="ghost" onClick={() => void reset()} disabled={busy !== null}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Voltar ao padrão
            </Button>
          )}
        </div>

        {preview && (
          <div className="space-y-2">
            <div className="text-xs text-gray-500">
              Prévia com dados de exemplo. Assunto: <span className="text-gray-800">{preview.subject}</span>
            </div>
            <iframe
              title="Prévia do e-mail"
              sandbox=""
              srcDoc={preview.html}
              className="w-full rounded border border-gray-200"
              style={{ height: 520 }}
            />
          </div>
        )}

        <div className="text-xs text-gray-500">
          O e-mail sai com o logo e a cor da sua empresa. Os botões para ver, aprovar, conversar e baixar o PDF entram sempre.
        </div>
      </CardContent>
    </Card>
  );
}

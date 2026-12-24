import { useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { CircleCheck, ImagePlus, Loader2, MessageSquareWarning, X } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { REPORT_PROBLEM_EVENT } from '../../lib/reportProblem';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Textarea } from '../ui/textarea';
import './report-problem.css';

const CATEGORIES = [
  { value: 'BUG', label: 'Algo não funciona' },
  { value: 'WRONG_INFO', label: 'Informação errada' },
  { value: 'QUESTION', label: 'Dúvida' },
  { value: 'SUGGESTION', label: 'Sugestão' },
];
const MAX_IMAGES = 3;
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

type Shot = { file: File; url: string };

type Props = { open: boolean; onClose: () => void; errorText?: string };

export function ReportProblemDialog({ open, onClose, errorText }: Props) {
  const [category, setCategory] = useState('BUG');
  const [description, setDescription] = useState('');
  const [blocking, setBlocking] = useState(false);
  const [shots, setShots] = useState<Shot[]>([]);
  const [page, setPage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ number: number; imagesFailed: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const shotsRef = useRef<Shot[]>([]);
  shotsRef.current = shots;

  const clear = () => {
    shotsRef.current.forEach((s) => URL.revokeObjectURL(s.url));
    setShots([]);
    setDescription('');
    setCategory('BUG');
    setBlocking(false);
  };

  useEffect(() => {
    if (!open) return;
    setPage(window.location.pathname + window.location.search);
    setSent(null);
    setError('');
  }, [open]);
  useEffect(() => () => shotsRef.current.forEach((s) => URL.revokeObjectURL(s.url)), []);

  const addFiles = (files: File[]) => {
    setError('');
    const good: File[] = [];
    for (const file of files) {
      const ext = TYPES[file.type];
      if (!ext) setError('Envie imagens em PNG, JPG ou WEBP.');
      else if (file.size > MAX_BYTES) setError('Cada imagem pode ter até 8 MB.');
      // Nome neutro: o servidor confere a extensão e o nome original não interessa.
      else good.push(new File([file], `imagem.${ext}`, { type: file.type }));
    }
    const room = MAX_IMAGES - shotsRef.current.length;
    if (good.length > room) setError(`Você pode enviar até ${MAX_IMAGES} imagens.`);
    const added = good.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) }));
    if (added.length) setShots((list) => [...list, ...added]);
  };

  const onPaste = (e: ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'));
    if (!files.length || sent || sending) return;
    e.preventDefault();
    addFiles(files);
  };

  const removeShot = (url: string) => {
    URL.revokeObjectURL(url);
    setShots((list) => list.filter((s) => s.url !== url));
  };

  const send = async () => {
    if (description.trim().length < 10) {
      setError('Conte o que aconteceu com um pouco mais de detalhe.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const form = new FormData();
      form.append('category', category);
      form.append('description', description.trim());
      form.append('blocking', String(blocking));
      form.append('page', page);
      form.append('screenSize', `${window.innerWidth}x${window.innerHeight}`);
      form.append('appVersion', String(import.meta.env.VITE_GIT_SHA || '').slice(0, 12));
      if (errorText) form.append('errorText', errorText);
      shots.forEach((s) => form.append('images', s.file));
      const res = await apiClient.post<{ number: number; imagesFailed: number }>('/problem-reports', form);
      clear();
      setSent(res.data);
    } catch (err: any) {
      const message = err?.response?.data?.message;
      setError((Array.isArray(message) ? message.join(' ') : message) || 'Não foi possível enviar agora. Seu texto continua aqui. Tente de novo.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !sending) onClose(); }}>
      <DialogContent className="om-report" onPaste={onPaste}>
        {sent ? (
          <>
            <DialogHeader icon={CircleCheck} iconTone="green">
              <DialogTitle>Relato {sent.number} enviado</DialogTitle>
              <DialogDescription>Obrigado por avisar. Quando resolvermos, a resposta aparece no sininho do painel.</DialogDescription>
            </DialogHeader>
            {sent.imagesFailed > 0 ? <p className="om-report-err" role="alert">O texto chegou, mas {sent.imagesFailed === 1 ? 'uma imagem não foi enviada' : `${sent.imagesFailed} imagens não foram enviadas`}.</p> : null}
            <DialogFooter><Button type="button" onClick={onClose}>Fechar</Button></DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader icon={MessageSquareWarning}>
              <DialogTitle>Relatar problema</DialogTitle>
              <DialogDescription>Conte o que aconteceu. A equipe da OneMedia recebe na hora.</DialogDescription>
            </DialogHeader>
            <fieldset className="om-report-types" disabled={sending}>
              <legend>O que você quer relatar?</legend>
              {CATEGORIES.map((c) => (
                <label key={c.value} className={category === c.value ? 'is-on' : ''}>
                  <input type="radio" name="report-category" value={c.value} checked={category === c.value} onChange={() => setCategory(c.value)} />
                  {c.label}
                </label>
              ))}
            </fieldset>
            <div>
              <label className="om-report-l" htmlFor="report-description">O que aconteceu?</label>
              <Textarea id="report-description" rows={5} maxLength={3000} value={description} disabled={sending} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: cliquei em Salvar no cadastro do ponto e nada aconteceu." />
            </div>
            <label className="om-report-check">
              <input type="checkbox" checked={blocking} disabled={sending} onChange={(e) => setBlocking(e.target.checked)} />
              Isso impede o meu trabalho
            </label>
            <div>
              <span className="om-report-l">Imagens (opcional, até {MAX_IMAGES})</span>
              <div className="om-report-shots">
                {shots.map((s, i) => (
                  <span key={s.url} className="om-report-shot">
                    <img src={s.url} alt={`Imagem ${i + 1}`} />
                    <button type="button" onClick={() => removeShot(s.url)} disabled={sending} aria-label={`Remover imagem ${i + 1}`}><X /></button>
                  </span>
                ))}
                {shots.length < MAX_IMAGES ? (
                  <button type="button" className="om-report-add" disabled={sending} onClick={() => fileRef.current?.click()}>
                    <ImagePlus /> <span>Escolher imagem<small>ou cole um print aqui</small></span>
                  </button>
                ) : null}
              </div>
              <input ref={fileRef} type="file" hidden multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
            </div>
            <p className="om-report-note">Junto com o relato enviamos seu nome, e-mail e empresa, a tela em que você está, o navegador e o horário. Não inclua senhas nem dados de cartão.</p>
            {error ? <p className="om-report-err" role="alert">{error}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={sending}>Cancelar</Button>
              <Button type="button" onClick={() => void send()} disabled={sending}>
                {sending ? <><Loader2 className="h-4 w-4 animate-spin" /> Enviando…</> : 'Enviar relato'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Fica montado no painel e abre quando alguém chama openReportProblem(). */
export function ReportProblemHost() {
  const [state, setState] = useState<{ open: boolean; errorText?: string }>({ open: false });
  useEffect(() => {
    const onOpen = (e: Event) => setState({ open: true, errorText: (e as CustomEvent).detail?.errorText });
    window.addEventListener(REPORT_PROBLEM_EVENT, onOpen);
    return () => window.removeEventListener(REPORT_PROBLEM_EVENT, onOpen);
  }, []);
  return <ReportProblemDialog open={state.open} errorText={state.errorText} onClose={() => setState((s) => ({ ...s, open: false }))} />;
}

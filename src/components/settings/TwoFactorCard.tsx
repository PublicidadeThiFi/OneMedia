import { useEffect, useState } from 'react';
import { Copy, Download, KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { getApiError } from '../../lib/getApiError';
import { useAuth } from '../../contexts/AuthContext';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';

type Status = {
  enabled: boolean;
  recoveryCodesLeft: number;
  required: boolean;
  requiredFrom: string | null;
};

type Setup = { secret: string; otpauthUrl: string; qrSvg: string };

export function formatDeadline(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  } catch {
    return '';
  }
}

function downloadCodes(codes: string[]) {
  const text = [
    'OneMedia - códigos de recuperação da verificação em duas etapas',
    'Cada código funciona uma única vez. Guarde em local seguro.',
    '',
    ...codes,
    '',
  ].join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'onemedia-codigos-de-recuperacao.txt';
  a.click();
  URL.revokeObjectURL(url);
}

/** Lista de códigos de recuperação mostrada uma única vez. */
function RecoveryCodes({ codes }: { codes: string[] }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 rounded-lg border bg-amber-50 p-3 font-mono text-sm" style={{ borderColor: '#fde68a' }}>
        {codes.map((c) => (
          <span key={c} className="text-center">{c}</span>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => downloadCodes(codes)}>
          <Download className="w-4 h-4 mr-1" /> Baixar
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void navigator.clipboard?.writeText(codes.join('\n'));
            toast.success('Códigos copiados.');
          }}
        >
          <Copy className="w-4 h-4 mr-1" /> Copiar
        </Button>
      </div>
      <p className="text-xs text-gray-600">
        Guarde estes códigos fora do celular (papel, gerenciador de senhas). Eles não aparecem de novo.
      </p>
    </div>
  );
}

/**
 * Passo a passo para ligar a 2FA. Usado no Perfil e na tela obrigatória.
 * onDone é chamado depois que o usuário confirma que guardou os códigos.
 */
export function TwoFactorSetupFlow({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [showSecret, setShowSecret] = useState(false);

  const start = async () => {
    setLoading(true);
    try {
      const res = await apiClient.post<Setup>('/auth/2fa/setup');
      setSetup(res.data);
    } catch (err) {
      toast.error(getApiError(err, 'Não foi possível começar. Tente de novo.').message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirm = async () => {
    setLoading(true);
    try {
      const res = await apiClient.post<{ recoveryCodes: string[] }>('/auth/2fa/enable', { code: code.trim() });
      setCodes(res.data.recoveryCodes || []);
      toast.success('Verificação em duas etapas ligada.');
    } catch (err) {
      toast.error(getApiError(err, 'Código incorreto. Tente de novo.').message);
    } finally {
      setLoading(false);
    }
  };

  if (codes) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-700">
          Pronto! Se perder o celular, use um destes códigos para entrar:
        </p>
        <RecoveryCodes codes={codes} />
        <Button type="button" className="w-full" onClick={onDone}>
          Já guardei os códigos
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="space-y-1 text-sm text-gray-700 pl-5" style={{ listStyleType: 'decimal' }}>
        <li>Instale no celular um aplicativo autenticador (Google Authenticator, Microsoft Authenticator ou outro).</li>
        <li>No aplicativo, toque em “adicionar” e leia o QR code abaixo.</li>
        <li>Digite o código de 6 dígitos que aparecer.</li>
      </ol>

      <div className="flex flex-col items-center gap-2">
        {setup ? (
          <img
            src={`data:image/svg+xml;utf8,${encodeURIComponent(setup.qrSvg)}`}
            alt="QR code para o aplicativo autenticador"
            className="rounded-lg border border-gray-200 bg-white p-2"
            style={{ width: 192, height: 192 }}
          />
        ) : (
          <div className="rounded-lg border border-gray-200 bg-gray-50" style={{ width: 192, height: 192 }} />
        )}
        {setup && (
          <button type="button" className="text-xs text-blue-600 hover:underline" onClick={() => setShowSecret((v) => !v)}>
            {showSecret ? 'Esconder chave' : 'Não consegue ler? Digite a chave no aplicativo'}
          </button>
        )}
        {setup && showSecret && (
          <code className="break-all rounded bg-gray-100 px-2 py-1 text-xs">{setup.secret}</code>
        )}
      </div>

      <Input
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="Código de 6 dígitos"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="text-center tracking-widest text-lg"
      />
      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
        )}
        <Button type="button" className="flex-1" onClick={confirm} disabled={loading || !setup || code.length !== 6}>
          {loading ? 'Confirmando…' : 'Ligar verificação'}
        </Button>
      </div>
    </div>
  );
}

/** Perfil: ligar/desligar a 2FA e gerar novos códigos de recuperação. */
export function TwoFactorCard() {
  const { refreshMe } = useAuth();
  const [status, setStatus] = useState<Status | null>(null);
  const [mode, setMode] = useState<null | 'setup' | 'disable' | 'codes'>(null);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [newCodes, setNewCodes] = useState<string[] | null>(null);

  const load = async () => {
    try {
      const res = await apiClient.get<Status>('/auth/2fa');
      setStatus(res.data);
    } catch {
      setStatus(null);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const close = () => {
    setMode(null);
    setPassword('');
    setCode('');
    setNewCodes(null);
  };

  const afterChange = async () => {
    close();
    await load();
    await refreshMe().catch(() => null);
  };

  const disable = async () => {
    setBusy(true);
    try {
      await apiClient.post('/auth/2fa/disable', { password, code: code.trim() });
      toast.success('Verificação em duas etapas desligada.');
      await afterChange();
    } catch (err) {
      toast.error(getApiError(err, 'Não foi possível desligar. Confira a senha e o código.').message);
    } finally {
      setBusy(false);
    }
  };

  const regenerate = async () => {
    setBusy(true);
    try {
      const res = await apiClient.post<{ recoveryCodes: string[] }>('/auth/2fa/recovery-codes', { code: code.trim() });
      setNewCodes(res.data.recoveryCodes || []);
      await load();
    } catch (err) {
      toast.error(getApiError(err, 'Código incorreto.').message);
    } finally {
      setBusy(false);
    }
  };

  const deadline = formatDeadline(status?.requiredFrom);

  return (
    <Card className="border-gray-200" data-testid="two-factor-card">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium">Verificação em duas etapas</span>
          {status?.enabled && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700">
              <ShieldCheck className="w-3 h-3" /> Ligada
            </span>
          )}
        </div>

        {!status ? (
          <p className="text-sm text-gray-500">Carregando…</p>
        ) : status.enabled ? (
          <>
            <p className="text-sm text-gray-600">
              Além da senha, o login pede o código do aplicativo autenticador do seu celular.
              Restam {status.recoveryCodesLeft} códigos de recuperação.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setMode('codes')}>
                <KeyRound className="w-4 h-4 mr-1" /> Gerar novos códigos de recuperação
              </Button>
              {!status.required && (
                <Button type="button" variant="outline" size="sm" onClick={() => setMode('disable')}>
                  Desligar
                </Button>
              )}
            </div>
            {status.required && (
              <p className="text-xs text-gray-500">Obrigatória para o perfil Administrativo: não pode ser desligada.</p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-gray-600">
              Protege sua conta mesmo se alguém descobrir sua senha: o login também pede um código do seu celular.
            </p>
            {status.requiredFrom && (
              <p className="text-sm text-amber-700">
                {status.required
                  ? 'Obrigatória para o perfil Administrativo. Ligue agora para continuar usando o painel.'
                  : `Será obrigatória para o perfil Administrativo a partir de ${deadline}.`}
              </p>
            )}
            <Button type="button" size="sm" onClick={() => setMode('setup')}>
              Ligar verificação em duas etapas
            </Button>
          </>
        )}
      </CardContent>

      <Dialog open={mode === 'setup'} onOpenChange={(o) => !o && void afterChange()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ligar verificação em duas etapas</DialogTitle>
            <DialogDescription>Leva menos de um minuto.</DialogDescription>
          </DialogHeader>
          {mode === 'setup' && <TwoFactorSetupFlow onDone={() => void afterChange()} onCancel={close} />}
        </DialogContent>
      </Dialog>

      <Dialog open={mode === 'disable'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Desligar verificação em duas etapas</DialogTitle>
            <DialogDescription>Confirme com sua senha e com o código do aplicativo.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input type="password" placeholder="Sua senha" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            <Input placeholder="Código do aplicativo ou de recuperação" value={code} onChange={(e) => setCode(e.target.value.slice(0, 12))} autoComplete="one-time-code" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={busy}>Cancelar</Button>
            <Button type="button" variant="destructive" onClick={disable} disabled={busy || !password || code.trim().length < 6}>
              {busy ? 'Desligando…' : 'Desligar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mode === 'codes'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Novos códigos de recuperação</DialogTitle>
            <DialogDescription>Os códigos antigos deixam de valer.</DialogDescription>
          </DialogHeader>
          {newCodes ? (
            <>
              <RecoveryCodes codes={newCodes} />
              <DialogFooter>
                <Button type="button" onClick={close}>Já guardei os códigos</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <Input
                inputMode="numeric"
                placeholder="Código de 6 dígitos do aplicativo"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={close} disabled={busy}>Cancelar</Button>
                <Button type="button" onClick={regenerate} disabled={busy || code.length !== 6}>
                  {busy ? 'Gerando…' : 'Gerar'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

import { useState } from 'react';
import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import {
  DELETE_ACCOUNT_WORD,
  confirmationMatches,
  downloadJson,
  exportFileName,
  privacyErrorMessage,
} from '../../lib/privacy';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';

/** Onda 4 (LGPD): o próprio usuário baixa os seus dados ou exclui a conta. */
export function PrivacyCard() {
  const { user, logout } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const exportData = async () => {
    setExporting(true);
    try {
      const res = await apiClient.get('/privacy/me/export');
      downloadJson(exportFileName(user?.name || 'meus-dados'), res.data);
      toast.success('Arquivo com os seus dados baixado.');
    } catch {
      toast.error('Não foi possível gerar o arquivo. Tente de novo.');
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await apiClient.post('/privacy/me/delete', { confirmation: word, password });
      toast.success('Conta excluída.');
      setOpen(false);
      logout();
    } catch (err) {
      toast.error(privacyErrorMessage(err, 'Não foi possível excluir a conta. Tente de novo.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="border-gray-200" data-testid="privacy-card">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium">Seus dados (LGPD)</span>
        </div>
        <p className="text-sm text-gray-600">
          Vale só para <b>você</b> (o seu usuário). Baixe uma cópia dos seus dados pessoais ou exclua a sua conta: a exclusão
          apaga nome, e-mail, telefone e senha e o que você fez na empresa continua no histórico, sem o seu nome. A empresa,
          os outros usuários e a assinatura continuam funcionando. Para fechar a empresa inteira, use "Encerrar empresa"
          (só administradores). Se você for o único administrador, a exclusão fica bloqueada até outra pessoa receber o
          perfil Administrativo, para a empresa nunca ficar sem dono.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void exportData()} disabled={exporting}>
            <Download className="w-4 h-4 mr-2" />
            {exporting ? 'Gerando…' : 'Baixar meus dados'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-red-600 border-red-200 hover:bg-red-50"
            onClick={() => {
              setWord('');
              setPassword('');
              setOpen(true);
            }}
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Excluir minha conta
          </Button>
        </div>
      </CardContent>

      <Dialog open={open} onOpenChange={(v) => !deleting && setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir minha conta</DialogTitle>
            <DialogDescription>
              Você perde o acesso na hora e não dá para desfazer. Se for o único administrador da empresa, passe o perfil
              Administrativo para outra pessoa antes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm text-gray-700">
              Sua senha
              <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="block text-sm text-gray-700">
              Digite {DELETE_ACCOUNT_WORD} para confirmar
              <Input value={word} onChange={(e) => setWord(e.target.value)} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={deleting}>
              Cancelar
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={deleting || !confirmationMatches(word, DELETE_ACCOUNT_WORD)}
              onClick={() => void deleteAccount()}
            >
              {deleting ? 'Excluindo…' : 'Excluir conta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

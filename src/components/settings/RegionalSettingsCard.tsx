import { useState } from 'react';
import { Globe2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { useCompany } from '../../contexts/CompanyContext';
import { UserRoleType } from '../../types';
import { formatBRL, formatDateTimeBR } from '../../lib/format';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Label } from '../ui/label';

/** Onda 6 (preparação): idioma, moeda e fuso usados nos valores e datas do painel. */
const LOCALES: Array<[string, string]> = [
  ['pt-BR', 'Português (Brasil)'],
  ['pt-PT', 'Português (Portugal)'],
  ['es-419', 'Espanhol (América Latina)'],
  ['es-ES', 'Espanhol (Espanha)'],
  ['en-US', 'Inglês (EUA)'],
];
const CURRENCIES: Array<[string, string]> = [
  ['BRL', 'Real (R$)'],
  ['USD', 'Dólar americano (US$)'],
  ['EUR', 'Euro (€)'],
  ['ARS', 'Peso argentino'],
  ['CLP', 'Peso chileno'],
  ['COP', 'Peso colombiano'],
  ['MXN', 'Peso mexicano'],
  ['PEN', 'Sol peruano'],
  ['PYG', 'Guarani paraguaio'],
  ['UYU', 'Peso uruguaio'],
];
const TIME_ZONES: Array<[string, string]> = [
  ['America/Sao_Paulo', 'Brasília (UTC−3)'],
  ['America/Manaus', 'Manaus (UTC−4)'],
  ['America/Cuiaba', 'Cuiabá (UTC−4)'],
  ['America/Porto_Velho', 'Porto Velho (UTC−4)'],
  ['America/Rio_Branco', 'Rio Branco (UTC−5)'],
  ['America/Noronha', 'Fernando de Noronha (UTC−2)'],
  ['America/Argentina/Buenos_Aires', 'Buenos Aires'],
  ['America/Santiago', 'Santiago'],
  ['America/Asuncion', 'Assunção'],
  ['America/Montevideo', 'Montevidéu'],
  ['America/Bogota', 'Bogotá'],
  ['America/Lima', 'Lima'],
  ['America/Mexico_City', 'Cidade do México'],
  ['America/New_York', 'Nova York'],
  ['Europe/Lisbon', 'Lisboa'],
  ['Europe/Madrid', 'Madri'],
];

const selectClass = 'w-full h-9 rounded-md border border-gray-300 bg-white px-2 text-sm disabled:opacity-60';

export function RegionalSettingsCard() {
  const { user } = useAuth();
  const { company, updateCompanyData } = useCompany() as any;
  const canEdit = Boolean(user?.isSuperAdmin || (user?.roles ?? []).includes(UserRoleType.ADMINISTRATIVO));
  const [locale, setLocale] = useState<string>(company?.locale || 'pt-BR');
  const [currency, setCurrency] = useState<string>(company?.currency || 'BRL');
  const [timeZone, setTimeZone] = useState<string>(company?.timeZone || 'America/Sao_Paulo');
  const [saving, setSaving] = useState(false);
  const changed = locale !== (company?.locale || 'pt-BR') || currency !== (company?.currency || 'BRL') || timeZone !== (company?.timeZone || 'America/Sao_Paulo');

  const preview = (() => {
    try {
      return `${new Intl.NumberFormat(locale, { style: 'currency', currency }).format(1234.5)} · ${new Date().toLocaleString(locale, { timeZone })}`;
    } catch {
      return `${formatBRL(1234.5)} · ${formatDateTimeBR(new Date())}`;
    }
  })();

  const save = async () => {
    setSaving(true);
    try {
      await updateCompanyData({ locale, currency, timeZone });
      toast.success('Região e moeda salvas.');
    } catch {
      toast.error('Não foi possível salvar agora.');
    } finally {
      setSaving(false);
    }
  };

  const field = (id: string, label: string, value: string, set: (v: string) => void, options: Array<[string, string]>) => (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className={selectClass} value={value} disabled={!canEdit || saving} onChange={(e) => set(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  );

  return (
    <Card>
      <CardContent className="pt-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe2 className="w-5 h-5 text-gray-500" />
          <div>
            <p className="text-sm font-medium text-gray-900">Região e moeda</p>
            <p className="text-xs text-gray-500">Como valores e horários aparecem no painel. Para empresas no Brasil, deixe o padrão.</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {field('regional-locale', 'Idioma dos formatos', locale, setLocale, LOCALES)}
          {field('regional-currency', 'Moeda', currency, setCurrency, CURRENCIES)}
          {field('regional-tz', 'Fuso horário', timeZone, setTimeZone, TIME_ZONES)}
        </div>
        <p className="text-xs text-gray-500">Exemplo: {preview}</p>
        {canEdit && (
          <Button onClick={() => void save()} disabled={!changed || saving}>
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Salvar
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

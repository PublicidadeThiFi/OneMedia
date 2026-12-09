// Onda 5: dossiê do veículo para cadastro em órgão público.

export type DocStatus = 'VALID' | 'EXPIRING' | 'EXPIRED' | 'MISSING';
export type DossierDoc = { status: DocStatus; fileName: string | null; expiresAt: string | null };
export type DossierPoint = {
  id: string;
  name: string;
  mediaType: string;
  assetType: string;
  city: string;
  state: string;
  contract: DossierDoc;
  license: DossierDoc;
  problems: string[];
};
export type Dossier = {
  generatedAt: string;
  company: { name: string; cnpj: string | null; problems: string[] };
  points: DossierPoint[];
  summary: {
    points: number;
    ready: number;
    withCoordinates: number;
    withPrice: number;
    withContract: number;
    withLicense: number;
    expiring: number;
  };
};

export function docStatusLabel(s: DocStatus): string {
  switch (s) {
    case 'VALID':
      return 'Em dia';
    case 'EXPIRING':
      return 'Vence em breve';
    case 'EXPIRED':
      return 'Vencido';
    default:
      return 'Falta';
  }
}

export function docStatusTone(s: DocStatus): string {
  if (s === 'VALID') return 'text-green-700';
  if (s === 'EXPIRING') return 'text-amber-700';
  return 'text-red-600';
}

export type ChecklistItem = { label: string; done: number; total: number };

/** Itens do cadastro (SECOM) com quantos pontos já atendem cada um. */
export function checklist(d: Dossier): ChecklistItem[] {
  const total = d.summary.points;
  return [
    { label: 'Tabela de preços', done: d.summary.withPrice, total },
    { label: 'Endereços com latitude e longitude', done: d.summary.withCoordinates, total },
    { label: 'Contrato de cada ponto', done: d.summary.withContract, total },
    { label: 'Licença ou alvará (via pública)', done: d.summary.withLicense, total },
  ];
}

/** Pontos com pendência primeiro, depois os prontos; dentro de cada grupo, por nome. */
export function sortPoints(points: DossierPoint[]): DossierPoint[] {
  return [...points].sort((a, b) => {
    const pa = a.problems.length ? 0 : 1;
    const pb = b.problems.length ? 0 : 1;
    return pa - pb || a.name.localeCompare(b.name, 'pt-BR');
  });
}

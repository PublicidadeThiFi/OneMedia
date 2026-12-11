import type { PlatformModule } from './platformAccess';

export type DoohFoundationSection =
  | 'home'
  | 'screens'
  | 'library'
  | 'playlists'
  | 'scheduling'
  | 'reports';

export const PRODUCT_HOME_PATHS: Record<PlatformModule, string> = {
  OOH: '/app/home',
  DOOH: '/app/dooh',
};

export const DOOH_SECTION_PATHS: Record<DoohFoundationSection, string> = {
  home: '/app/dooh',
  screens: '/app/dooh/screens',
  library: '/app/dooh/library',
  playlists: '/app/dooh/playlists',
  scheduling: '/app/dooh/scheduling',
  reports: '/app/dooh/reports',
};

export const DOOH_SECTION_LABELS: Record<DoohFoundationSection, string> = {
  home: 'Visão geral',
  screens: 'Telas e dispositivos',
  library: 'Mídias',
  playlists: 'Playlists',
  scheduling: 'Programação',
  reports: 'Relatórios',
};

export function getProductModuleFromPath(pathname: string): PlatformModule {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/app/dooh' || normalized.startsWith('/app/dooh/')
    ? 'DOOH'
    : 'OOH';
}

export function getProductHomePath(module: PlatformModule): string {
  return PRODUCT_HOME_PATHS[module];
}

export function getDoohSectionFromPath(pathname: string): DoohFoundationSection {
  const normalized = pathname.replace(/\/+$/, '') || '/';

  if (normalized === DOOH_SECTION_PATHS.screens) return 'screens';
  if (normalized === DOOH_SECTION_PATHS.library) return 'library';
  if (normalized === DOOH_SECTION_PATHS.playlists) return 'playlists';
  if (normalized === DOOH_SECTION_PATHS.scheduling) return 'scheduling';
  if (normalized === DOOH_SECTION_PATHS.reports) return 'reports';

  return 'home';
}

/** Telas comuns a OOH e DOOH (configurações e assinatura). */
export function isSharedAppPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/app/settings' || normalized.startsWith('/app/settings/');
}

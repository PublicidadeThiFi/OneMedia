import type { ReactNode } from 'react';
/** UX01–UX05: switches presentation only; authorization and mutations remain in the existing modules. */
export interface DoohWorkspaceTab<T extends string> { id: T; label: string; description?: string }

export function DoohWorkspaceTabs<T extends string>({ tabs, selected, onSelect, label, actions }: {
  tabs: readonly DoohWorkspaceTab<T>[];
  selected: T;
  onSelect: (value: T) => void;
  label: string;
  actions?: ReactNode;
}) {
  const note = tabs.find(tab => tab.id === selected)?.description;
  return <nav aria-label={label}>
    <div className="om-dtabs items-end">
      <div className="om-dtabs-list" role="group" aria-label={label}>
        {tabs.map(tab => <button key={tab.id} type="button" onClick={() => onSelect(tab.id)}
          aria-pressed={selected === tab.id} className="om-dtab">
          {tab.label}
        </button>)}
      </div>
      {actions && <div className="ml-auto flex flex-wrap gap-2 pb-2">{actions}</div>}
    </div>
    {note && <p className="om-dtabs-note" role="status">{note}</p>}
  </nav>;
}

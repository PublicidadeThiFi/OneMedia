import type { ComponentType, ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';

export interface RowAction {
  label: ReactNode;
  icon?: ComponentType<{ className?: string }>;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Linha separadora antes deste item. */
  separated?: boolean;
  hidden?: boolean;
}

/** Menu "⋯" no fim de cada linha, no lugar de vários ícones soltos. */
export function RowActions({ actions, label = 'Ações' }: { actions: RowAction[]; label?: string }) {
  const visible = actions.filter((a) => !a.hidden);
  if (!visible.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="om-row-btn"
          aria-label={label}
          title={label}
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="om-row-menu" onClick={(e) => e.stopPropagation()}>
        {visible.map((a, i) => {
          const Icon = a.icon;
          return (
            <div key={i}>
              {a.separated && i > 0 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem
                disabled={a.disabled}
                onSelect={() => a.onSelect()}
                className={a.danger ? 'om-row-danger' : undefined}
              >
                {Icon ? <Icon className="h-4 w-4" /> : null}
                {a.label}
              </DropdownMenuItem>
            </div>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

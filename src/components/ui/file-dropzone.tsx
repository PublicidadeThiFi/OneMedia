import * as React from 'react';
import { toast } from 'sonner';
import { cn } from './utils';
import { pickDroppedFiles } from '../../lib/fileAccept';

export { fileMatchesAccept, pickDroppedFiles } from '../../lib/fileAccept';

/**
 * Lets the user drag files from the computer and drop them on any area that
 * contains an `<input type="file">`. The dropped files are handed to that input
 * as if they had been picked in the file dialog, so the existing onChange
 * handlers keep working unchanged. `accept`, `multiple` and `disabled` of the
 * input are respected.
 */

function hasFiles(e: React.DragEvent): boolean {
  return Array.from(e.dataTransfer?.types ?? []).includes('Files');
}

type Props = React.HTMLAttributes<HTMLDivElement> & {
  /** Text shown while files are dragged over the area. */
  label?: string;
  /** Pick a specific input inside the area (CSS selector). Defaults to the first enabled file input. */
  inputSelector?: string;
  disabled?: boolean;
};

export function FileDropZone({ label, inputSelector, disabled, className, children, ...rest }: Props) {
  const ref = React.useRef<HTMLDivElement>(null);
  const depth = React.useRef(0);
  const [over, setOver] = React.useState(false);

  const findInput = (): HTMLInputElement | null => {
    const root = ref.current;
    if (!root) return null;
    if (inputSelector) return root.querySelector<HTMLInputElement>(inputSelector);
    const inputs = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="file"]'));
    return inputs.find((i) => !i.disabled) ?? null;
  };

  const onDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (disabled || !hasFiles(e)) return;
    e.preventDefault();
    depth.current += 1;
    setOver(true);
  };
  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (disabled || !hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = findInput() ? 'copy' : 'none';
  };
  const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (disabled || !hasFiles(e)) return;
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) setOver(false);
  };
  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (disabled || !hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    depth.current = 0;
    setOver(false);
    const input = findInput();
    if (!input || input.disabled) return;
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (!dropped.length) return;
    const { accepted, rejected } = pickDroppedFiles(dropped, input.accept, input.multiple);
    if (!accepted.length) {
      toast.error('Esse tipo de arquivo não é aceito neste campo.');
      return;
    }
    if (rejected.length) toast.info(`${rejected.length} arquivo(s) ignorado(s): tipo não aceito neste campo.`);
    if (!input.multiple && dropped.length > 1) toast.info('Este campo aceita um arquivo por vez. Usei o primeiro.');
    try {
      const dt = new DataTransfer();
      accepted.forEach((f) => dt.items.add(f));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    } catch {
      toast.error('Não foi possível receber o arquivo arrastado. Clique para escolher.');
    }
  };

  return (
    <div
      ref={ref}
      {...rest}
      className={cn('relative', className)}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {children}
      {over && (
        <div
          className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center rounded-md border-2 border-dashed border-blue-400 bg-blue-50 text-blue-700 text-sm font-medium"
          style={{ opacity: 0.95 }}
        >
          {label ?? 'Solte o arquivo aqui'}
        </div>
      )}
    </div>
  );
}

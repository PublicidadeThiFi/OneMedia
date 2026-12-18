import * as React from 'react';
import { FileUp, ImagePlus, Film } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from './utils';
import { pickDroppedFiles } from '../../lib/fileAccept';

/**
 * Campo de arquivo em português (no lugar do "Choose Files / No file chosen"
 * do navegador). O <input type="file"> continua lá dentro, escondido: o mesmo
 * onChange, accept e multiple de antes. Também aceita arrastar e soltar.
 */
export const FilePickerInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  function FilePickerInput({ className, onChange, accept, multiple, disabled, ...props }, ref) {
    const innerRef = React.useRef<HTMLInputElement | null>(null);
    const [names, setNames] = React.useState<string[]>([]);
    const [over, setOver] = React.useState(false);

    const setRefs = (el: HTMLInputElement | null) => {
      innerRef.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = el;
    };

    const kind = String(accept || '');
    const Icon = kind.startsWith('image') ? ImagePlus : kind.startsWith('video') ? Film : FileUp;
    const what = kind.startsWith('image')
      ? multiple ? 'fotos' : 'uma foto'
      : kind.startsWith('video')
        ? multiple ? 'vídeos' : 'um vídeo'
        : multiple ? 'arquivos' : 'um arquivo';

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setNames(Array.from(e.target.files ?? []).map((f) => f.name));
      onChange?.(e);
    };

    const onDrop = (e: React.DragEvent<HTMLLabelElement>) => {
      e.preventDefault();
      setOver(false);
      const input = innerRef.current;
      if (!input || disabled) return;
      const dropped = Array.from(e.dataTransfer.files ?? []);
      if (!dropped.length) return;
      const { accepted } = pickDroppedFiles(dropped, input.accept, input.multiple);
      if (!accepted.length) {
        toast.error('Esse tipo de arquivo não é aceito neste campo.');
        return;
      }
      try {
        const dt = new DataTransfer();
        accepted.forEach((f) => dt.items.add(f));
        input.files = dt.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      } catch {
        toast.error('Não foi possível receber o arquivo arrastado. Clique para escolher.');
      }
    };

    // O formulário pode limpar o campo (value = ""): some o nome mostrado.
    React.useEffect(() => {
      const input = innerRef.current;
      if (!input || !names.length) return;
      const id = window.setInterval(() => {
        if (!input.value && names.length) setNames([]);
      }, 800);
      return () => window.clearInterval(id);
    }, [names.length]);

    return (
      <label
        className={cn('om-file', over && 'is-over', disabled && 'is-disabled', className)}
        onDragOver={(e) => {
          if (disabled) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <input
          ref={setRefs}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={handleChange}
          className="om-file-input"
          {...props}
        />
        <Icon className="om-file-ic" aria-hidden="true" />
        <span className="om-file-txt">
          {names.length ? (
            <b>{names.length === 1 ? names[0] : `${names.length} arquivos escolhidos`}</b>
          ) : (
            <b>
              Arraste {what} aqui ou <u>escolha no computador</u>
            </b>
          )}
          <small>{names.length ? 'Clique para trocar' : multiple ? 'Pode escolher mais de um' : 'Clique ou arraste para enviar'}</small>
        </span>
      </label>
    );
  },
);

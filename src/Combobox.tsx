import { Check, ChevronDown, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { plain } from './search.ts';

export interface Option {
  value: string;
  label: string;
  icon?: ReactNode;
}

interface Props {
  label: string;
  /** Shown when nothing is chosen. */
  placeholder: string;
  options: readonly Option[];
  /** '' for no choice. */
  value: string;
  onChange: (value: string) => void;
}

/** A list you can type in to narrow down. */
export function Combobox({ label, placeholder, options, value, onChange }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  /** null until the visitor types, so opening the list shows everything. */
  const [text, setText] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const chosen = options.find((option) => option.value === value);
  const shown = text ? options.filter((option) => plain(option.label).includes(plain(text))) : options;

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const show = () => {
    if (open) return;
    setOpen(true);
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
  };
  const close = () => {
    // Emptying the box means "any".
    if (text === '' && value) onChange('');
    setOpen(false);
    setText(null);
  };
  const choose = (option: Option) => {
    onChange(option.value);
    setOpen(false);
    setText(null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const last = shown.length - 1;
    if (event.key === 'Escape') {
      setOpen(false);
      setText(null);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (shown[active] && text !== '') choose(shown[active]);
      else close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) show();
      else setActive(event.key === 'ArrowDown' ? Math.min(last, active + 1) : Math.max(0, active - 1));
    }
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="combo">
        {!open && chosen?.icon}
        <input
          ref={input}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${id}-${shown[active].value}` : undefined}
          placeholder={placeholder}
          value={text ?? chosen?.label ?? ''}
          onFocus={(event) => event.target.select()}
          onClick={show}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onBlur={close}
          onKeyDown={onKeyDown}
        />
        {value ? (
          <button type="button" className="icon-button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => { onChange(''); setText(null); }}><X size={15} /></button>
        ) : (
          <ChevronDown size={16} aria-hidden="true" className="combo-arrow" />
        )}
        {open && (
          // Keeps the focus in the input, so a press on the list does not close it first.
          <ul className="options" id={`${id}-list`} role="listbox" aria-label={label} ref={list} onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()}>
            {shown.map((option, i) => (
              <li
                key={option.value}
                id={`${id}-${option.value}`}
                role="option"
                aria-selected={option.value === value}
                className={i === active ? 'active' : undefined}
                onClick={() => choose(option)}
              >
                {option.icon}
                <span>{option.label}</span>
                {option.value === value && <Check size={15} aria-hidden="true" />}
              </li>
            ))}
            {shown.length === 0 && <li className="none" role="presentation">No match</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

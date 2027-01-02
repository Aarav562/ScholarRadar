import { Search, X } from 'lucide-react';

interface Props {
  value: string;
  placeholder: string;
  onChange: (text: string) => void;
}

/** The page's one search box. App finds it by its id for the "/" shortcut. */
export function SearchField({ value, placeholder, onChange }: Props) {
  return (
    <div className="search" role="search">
      <Search size={16} aria-hidden="true" />
      <input id="search" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" placeholder={placeholder} aria-label={placeholder} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => event.key === 'Escape' && onChange('')} />
      {value && (
        <button type="button" className="icon-button" aria-label="Clear search" onClick={() => { onChange(''); document.getElementById('search')?.focus(); }}><X size={15} /></button>
      )}
    </div>
  );
}

import { ChevronDown, RotateCcw, X } from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { FIELDS, FUNDING, LEVELS, type Scholarship } from '../shared/schema.ts';
import { Combobox } from './Combobox.tsx';
import { ALL_COUNTRIES } from './countries.ts';
import { countActive, matches, NO_FILTERS, type DeadlineFilter, type Filters } from './filters.ts';
import { Flag } from './Flag.tsx';
import { FIELD_LABEL, FUNDING_LABEL, LEVEL_LABEL, MONTHS } from './labels.ts';

interface Props {
  scholarships: readonly Scholarship[];
  filters: Filters;
  matching: number;
  today: string;
  /** Shown over the page, so it needs its own way out. */
  drawer: boolean;
  onChange: (filters: Filters) => void;
  onClose: () => void;
}

const NATIONALITIES = ALL_COUNTRIES.map(({ code, name }) => ({ value: code, label: name, icon: <Flag code={code} size={18} /> }));
const FIELD_OPTIONS = FIELDS.map((field) => ({ value: field, label: FIELD_LABEL[field] }));

const toggled = <T,>(list: readonly T[], value: T) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

function Group({ title, active, children }: { title: string; active: number; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(true);
  return (
    <section className="group">
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {title}
          {!open && active > 0 && <span className="group-active">{active} set</span>}
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </h3>
      <div id={id} className="group-body" hidden={!open}>{children}</div>
    </section>
  );
}

function CheckList<T extends string>({ legend, options, labels, chosen, count, onToggle }: {
  legend: string;
  options: readonly T[];
  labels: Record<T, string>;
  chosen: readonly T[];
  count: (option: T) => number;
  onToggle: (option: T) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map((option) => {
        const found = count(option);
        return (
          <label key={option} className={`check ${found === 0 ? 'none' : ''}`}>
            <input type="checkbox" checked={chosen.includes(option)} onChange={() => onToggle(option)} />
            <span>{labels[option]}</span>
            <span className="check-count" aria-label={`${found} scholarship${found === 1 ? '' : 's'}`}>{found}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

function Segments<T extends string>({ legend, options, value, onChange }: { legend: string; options: readonly [T, string][]; value: string; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="segments">
        {options.map(([option, label]) => (
          <label key={option}>
            <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FilterPanel({ scholarships, filters, matching, today, drawer, onChange, onClose }: Props) {
  const set = (changes: Partial<Filters>) => onChange({ ...filters, ...changes });
  const active = countActive(filters);

  // How many scholarships each box would give with the other filters as they are.
  const counts = useMemo(() => {
    const count = (changes: Partial<Filters>) => scholarships.filter((item) => matches(item, { ...filters, ...changes }, today)).length;
    return {
      levels: Object.fromEntries(LEVELS.map((level) => [level, count({ levels: [level] })])),
      funding: Object.fromEntries(FUNDING.map((funding) => [funding, count({ funding: [funding] })])),
    };
  }, [scholarships, filters, today]);

  const month = filters.deadline.startsWith('month-');

  return (
    <div className="filters">
      <div className="filters-head">
        <h2 tabIndex={-1}>Filters{active > 0 && <span className="count" aria-label={`${active} in use`}>{active}</span>}</h2>
        {active > 0 && <button type="button" className="text-button" onClick={() => onChange(NO_FILTERS)}><RotateCcw size={14} aria-hidden="true" /> Reset</button>}
        {drawer && <button type="button" className="icon-button" aria-label="Close filters" onClick={onClose}><X size={18} /></button>}
      </div>

      <div className="filters-body">
        <Group title="About you" active={Number(filters.nationality !== '') + Number(filters.levels.length > 0)}>
          <Combobox label="Nationality" placeholder="Any nationality" options={NATIONALITIES} value={filters.nationality} onChange={(nationality) => set({ nationality })} />
          <CheckList legend="Study level" options={LEVELS} labels={LEVEL_LABEL} chosen={filters.levels} count={(level) => counts.levels[level]!} onToggle={(level) => set({ levels: toggled(filters.levels, level) })} />
        </Group>

        <Group title="Scholarship" active={Number(filters.field !== '') + Number(filters.funding.length > 0) + Number(filters.language !== 'any')}>
          <Combobox label="Field of study" placeholder="Any field" options={FIELD_OPTIONS} value={filters.field} onChange={(field) => set({ field: field as Filters['field'] })} />
          <CheckList legend="Funding" options={FUNDING} labels={FUNDING_LABEL} chosen={filters.funding} count={(funding) => counts.funding[funding]!} onToggle={(funding) => set({ funding: toggled(filters.funding, funding) })} />
          <Segments legend="Language test" options={[['any', 'Any'], ['required', 'Required'], ['not_required', 'Not needed']]} value={filters.language} onChange={(language: Filters['language']) => set({ language })} />
          {filters.language === 'not_required' && <p className="hint">Includes scholarships that don’t say.</p>}
        </Group>

        <Group title="Deadline" active={Number(filters.deadline !== 'any')}>
          <Segments legend="Open for applications" options={[['any', 'Any'], ['open', 'Open'], ['soon', 'Closing soon']]} value={filters.deadline} onChange={(deadline: DeadlineFilter) => set({ deadline })} />
          <label className="field">
            <span>Closing month</span>
            <span className="select">
              <select className={month ? '' : 'unset'} value={month ? filters.deadline : 'any'} onChange={(event) => set({ deadline: event.target.value as DeadlineFilter })}>
                <option value="any">Any month</option>
                {MONTHS.map((name, i) => <option key={name} value={`month-${i + 1}`}>{name}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
        </Group>
      </div>

      {(active > 0 || drawer) && (
        <div className="filters-foot" role="status">
          {drawer
            ? <button type="button" className="primary" onClick={onClose}>Show {matching} scholarship{matching === 1 ? '' : 's'}</button>
            : <><strong>{matching}</strong> of {scholarships.length} scholarships match{matching === 1 && 'es'}</>}
        </div>
      )}
    </div>
  );
}

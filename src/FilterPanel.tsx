import { FIELDS, FUNDING, LEVELS } from '../shared/schema.ts';
import { ALL_COUNTRIES } from './countries.ts';
import { countActive, NO_FILTERS, SOON_DAYS, type DeadlineFilter, type Filters } from './filters.ts';
import { FIELD_LABEL, FUNDING_LABEL, LEVEL_LABEL, MONTHS } from './labels.ts';

interface Props {
  filters: Filters;
  matching: number;
  onChange: (filters: Filters) => void;
  onClose: () => void;
}

const toggled = <T,>(list: readonly T[], value: T) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

export function FilterPanel({ filters, matching, onChange, onClose }: Props) {
  const set = (changes: Partial<Filters>) => onChange({ ...filters, ...changes });

  return (
    <div className="filters">
      <div className="panel-head">
        <h2>Filters</h2>
        <button type="button" className="link" disabled={countActive(filters) === 0} onClick={() => onChange(NO_FILTERS)}>
          Clear all
        </button>
      </div>

      <label className="field">
        Your nationality
        <select value={filters.nationality} onChange={(e) => set({ nationality: e.target.value })}>
          <option value="">Any</option>
          {ALL_COUNTRIES.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>

      <fieldset>
        <legend>Study level</legend>
        <div className="chips">
          {LEVELS.map((level) => (
            <label key={level} className="chip">
              <input type="checkbox" checked={filters.levels.includes(level)} onChange={() => set({ levels: toggled(filters.levels, level) })} />
              <span>{LEVEL_LABEL[level]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Funding</legend>
        <div className="chips">
          {FUNDING.map((funding) => (
            <label key={funding} className="chip">
              <input type="checkbox" checked={filters.funding.includes(funding)} onChange={() => set({ funding: toggled(filters.funding, funding) })} />
              <span>{FUNDING_LABEL[funding]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="field">
        Field of study
        <select value={filters.field} onChange={(e) => set({ field: e.target.value as Filters['field'] })}>
          <option value="">Any</option>
          {FIELDS.map((field) => <option key={field} value={field}>{FIELD_LABEL[field]}</option>)}
        </select>
      </label>

      <label className="field">
        Deadline
        <select value={filters.deadline} onChange={(e) => set({ deadline: e.target.value as DeadlineFilter })}>
          <option value="any">Any</option>
          <option value="open">Open now</option>
          <option value="soon">Closing within {SOON_DAYS} days</option>
          <optgroup label="Closes in">
            {MONTHS.map((month, i) => <option key={month} value={`month-${i + 1}`}>{month}</option>)}
          </optgroup>
        </select>
      </label>

      <label className="field">
        Language test
        <select value={filters.language} onChange={(e) => set({ language: e.target.value as Filters['language'] })}>
          <option value="any">Any</option>
          <option value="required">Required</option>
          <option value="not_required">Not required, or not stated</option>
        </select>
      </label>

      <button type="button" className="primary sheet-only" onClick={onClose}>
        Show {matching} scholarship{matching === 1 ? '' : 's'}
      </button>
    </div>
  );
}

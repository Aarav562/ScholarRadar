import { X } from 'lucide-react';
import { countryName } from './countries.ts';
import { NO_FILTERS, SOON_DAYS, type Filters } from './filters.ts';
import { FIELD_LABEL, FUNDING_LABEL, LEVEL_LABEL, MONTHS } from './labels.ts';

function deadlineLabel({ deadline }: Filters): string {
  if (deadline === 'open') return 'Open now';
  if (deadline === 'soon') return `Closes within ${SOON_DAYS} days`;
  return `Closes in ${MONTHS[Number(deadline.slice('month-'.length)) - 1]}`;
}

/** The filters in use, each with a button that removes it. */
export function ActiveFilters({ filters, onChange }: { filters: Filters; onChange: (filters: Filters) => void }) {
  const list: [label: string, without: Partial<Filters>][] = [];
  if (filters.nationality) list.push([`From ${countryName(filters.nationality)}`, { nationality: '' }]);
  for (const level of filters.levels) list.push([LEVEL_LABEL[level], { levels: filters.levels.filter((item) => item !== level) }]);
  for (const funding of filters.funding) list.push([FUNDING_LABEL[funding], { funding: filters.funding.filter((item) => item !== funding) }]);
  if (filters.field) list.push([FIELD_LABEL[filters.field], { field: '' }]);
  if (filters.deadline !== 'any') list.push([deadlineLabel(filters), { deadline: 'any' }]);
  if (filters.language !== 'any') list.push([filters.language === 'required' ? 'Language test required' : 'No language test', { language: 'any' }]);
  if (list.length === 0) return null;

  return (
    <div className="active-filters" role="group" aria-label="Filters in use">
      {list.map(([label, without]) => (
        <button key={label} type="button" aria-label={`Remove filter: ${label}`} onClick={() => onChange({ ...filters, ...without })}>
          {label} <X size={13} aria-hidden="true" />
        </button>
      ))}
      {list.length > 1 && <button type="button" className="text-button" onClick={() => onChange(NO_FILTERS)}>Clear all</button>}
    </div>
  );
}

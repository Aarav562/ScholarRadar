import { LEVELS, type Scholarship } from '../shared/schema.ts';
import { countryName } from './countries.ts';
import { eligibility, SOON_DAYS, status, type Filters } from './filters.ts';
import { FUNDING_LABEL, LEVEL_LABEL, statusText } from './labels.ts';

interface Props {
  country: string;
  scholarships: readonly Scholarship[];
  /** How many the country has before filtering. */
  total: number;
  filters: Filters;
  today: string;
  onOpen: (id: string) => void;
  onBack: () => void;
  onClear: () => void;
  /** How many scholarships in other countries are open to this country's citizens. */
  abroad: number;
  onAbroad: () => void;
}

export function CountryPanel({ country, scholarships, total, filters, today, onOpen, onBack, onClear, abroad, onAbroad }: Props) {
  const levels = LEVELS.filter((level) => filters.levels.length === 0 || filters.levels.includes(level));

  return (
    <div>
      <button type="button" className="link" onClick={onBack}>← All countries</button>
      <h2 className="title" tabIndex={-1}>{countryName(country)}</h2>

      {total === 0 && <p className="empty">We haven’t found a scholarship for studying here that an official page confirms.</p>}
      {total > 0 && scholarships.length === 0 && (
        <div className="empty">
          <p>{total === 1 ? 'The one scholarship here doesn’t match your filters.' : `None of the ${total} scholarships here match your filters.`}</p>
          <button type="button" className="primary" onClick={onClear}>Clear filters</button>
        </div>
      )}

      {levels.map((level) => {
        const items = scholarships.filter((item) => item.levels.includes(level));
        if (items.length === 0) return null;
        return (
          <section key={level} className="level">
            <h3>{LEVEL_LABEL[level]} <span>{items.length}</span></h3>
            <ul className="cards">
              {items.map((item) => {
                const now = status(item, today, { levels: [level], nationality: filters.nationality });
                const soon = now.state === 'open' && now.daysLeft <= SOON_DAYS;
                return (
                  <li key={item.id}>
                    <button type="button" className="card" onClick={() => onOpen(item.id)}>
                      <strong>{item.name}</strong>
                      <span>{FUNDING_LABEL[item.funding]}</span>
                      <span className={`status ${soon ? 'soon' : now.state}`}>{statusText(now)}</span>
                      {filters.nationality && eligibility(item, filters.nationality) === 'check' && (
                        <span className="check">Check eligibility for {countryName(filters.nationality)}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {abroad > 0 && (
        <section className="level abroad">
          <h3>From {countryName(country)}?</h3>
          <p className="muted">{abroad} scholarship{abroad === 1 ? '' : 's'} in other countries {abroad === 1 ? 'is' : 'are'} open to you.</p>
          <button type="button" className="link" onClick={onAbroad}>Show scholarships abroad →</button>
        </section>
      )}
    </div>
  );
}

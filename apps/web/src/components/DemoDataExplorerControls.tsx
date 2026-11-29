import { reasonCatalog, reasonLabel } from '../catalog.ts';
import { translate } from '../i18n.ts';
import type { DemoDataQuery, DemoDataQueryPatch, Locale } from '../types.ts';

interface DemoDataExplorerControlsProps {
  query: DemoDataQuery;
  locale: Locale;
  showClear: boolean;
  onQueryChange: (patch: DemoDataQueryPatch) => void;
  onClearFilters: () => void;
}

export default function DemoDataExplorerControls({
  query,
  locale,
  showClear,
  onQueryChange,
  onClearFilters,
}: DemoDataExplorerControlsProps) {
  const t = translate(locale);
  const labelClass =
    'block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300';

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      className="mt-5 grid min-w-0 gap-3 sm:grid-cols-3"
    >
      <div className="min-w-0">
        <label htmlFor="demo-search" className={labelClass}>
          {t.demoData.searchLabel}
        </label>
        <input
          id="demo-search"
          type="search"
          className="form-field mt-1.5"
          value={query.q}
          onChange={(event) => onQueryChange({ q: event.target.value })}
        />
      </div>

      <div className="min-w-0">
        <label htmlFor="demo-reason" className={labelClass}>
          {t.demoData.reasonFilterLabel}
        </label>
        <select
          id="demo-reason"
          className="form-field mt-1.5"
          value={query.reason}
          onChange={(event) =>
            onQueryChange({ reason: event.target.value as DemoDataQuery['reason'] })
          }
        >
          <option value="">{t.demoData.allReasons}</option>
          {reasonCatalog.map((option) => (
            <option key={option.code} value={option.code}>
              {reasonLabel(option.code, locale)}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-0">
        <label htmlFor="demo-sort" className={labelClass}>
          {t.demoData.sortLabel}
        </label>
        <select
          id="demo-sort"
          className="form-field mt-1.5"
          value={query.sort}
          onChange={(event) =>
            onQueryChange({ sort: event.target.value as DemoDataQuery['sort'] })
          }
        >
          <option value="newest">{t.demoData.sortNewest}</option>
          <option value="oldest">{t.demoData.sortOldest}</option>
          <option value="title_az">{t.demoData.sortTitleAz}</option>
        </select>
      </div>

      {showClear && (
        <button
          type="button"
          onClick={onClearFilters}
          className="secondary-button justify-self-start py-2"
        >
          {t.demoData.clearFilters}
        </button>
      )}
    </form>
  );
}

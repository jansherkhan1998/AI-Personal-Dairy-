import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Pencil, Trash2, X, Inbox } from 'lucide-react';
import { CATEGORIES, INCOME_CATEGORIES, METHODS, getCategory, getMethod } from '../constants';
import { formatDateTime, money, parseDateInput, presetRange } from '../utils';
import EntryForm from './EntryForm';
import Modal from './Modal';
import ConfirmDialog from './ConfirmDialog';
import { cardCls, inputCls } from './ui';

const PRESETS = [
  ['all', 'All Time'],
  ['today', 'Today'],
  ['week', 'This Week'],
  ['month', 'This Month'],
  ['custom', 'Custom'],
];
const SORTS = [
  ['newest', 'Newest First'],
  ['oldest', 'Oldest First'],
  ['high', 'Highest Amount'],
  ['low', 'Lowest Amount'],
];
const SORTERS = {
  newest: (a, b) => b.date - a.date,
  oldest: (a, b) => a.date - b.date,
  high: (a, b) => b.amount - a.amount,
  low: (a, b) => a.amount - b.amount,
};

export default function HistoryTab({ txs, loading, currency, onUpdate, onDelete, constructionEntries = [], constructionOptions = [], constructionObligations = [], constructionPayments = [] }) {
  const [search, setSearch] = useState('');
  const [preset, setPreset] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [cat, setCat] = useState('all');
  const [method, setMethod] = useState('all');
  const [type, setType] = useState('all');
  const [sort, setSort] = useState('newest');
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(60);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const allRecords = useMemo(() => {
    const optionName = (id) => constructionOptions.find((item) => item.id === id)?.name || '';
    const newConstruction = constructionEntries.map((entry) => {
      const isContractor = entry.entryType === 'contractor';
      const label = isContractor
        ? ['Contractor', optionName(entry.contractorId) || entry.person, optionName(entry.floorId), optionName(entry.categoryId)].filter(Boolean).join(' · ')
        : ['Other Construction', optionName(entry.categoryId), entry.person].filter(Boolean).join(' · ');
      return { ...entry, id: 'construction-' + entry.id, type: 'expense', category: 'other', note: label + (entry.description ? ' · ' + entry.description : ''), isConstruction: true, sourceLabel: label };
    });
    const legacyConstruction = constructionPayments.map((payment) => {
      const obligation = constructionObligations.find((item) => item.id === payment.obligationId);
      if (!obligation) return null;
      const label = (obligation.kind === 'contractor' ? 'Contractor' : 'Other Construction') + ' · ' + (obligation.counterparty || obligation.title || 'Older record') + ' · ' + (obligation.category || '');
      return { ...payment, id: 'legacy-construction-' + payment.id, type: 'expense', category: 'other', note: label, isConstruction: true, sourceLabel: label };
    }).filter(Boolean);
    return [...txs, ...newConstruction, ...legacyConstruction];
  }, [txs, constructionEntries, constructionOptions, constructionObligations, constructionPayments]);

  const filtered = useMemo(() => {
    let lo = -Infinity;
    let hi = Infinity;
    if (preset === 'custom') {
      if (from) lo = parseDateInput(from);
      if (to) hi = parseDateInput(to, true);
    } else {
      [lo, hi] = presetRange(preset);
    }
    const q = search.trim().toLowerCase();
    const qNum = q.replace(/,/g, '');
    return allRecords
      .filter((t) => {
        if (t.date < lo || t.date > hi) return false;
        if (cat !== 'all' && t.category !== cat) return false;
        if (method !== 'all' && t.method !== method) return false;
        if (type !== 'all' && t.type !== type) return false;
        if (q) {
          const hay = `${t.note || ''} ${getCategory(t.category).label} ${getMethod(t.method).label} ${t.type}`.toLowerCase();
          if (!hay.includes(q) && !String(t.amount).includes(qNum)) return false;
        }
        return true;
      })
      .sort(SORTERS[sort]);
  }, [allRecords, search, preset, from, to, cat, method, type, sort]);

  const totals = useMemo(() => {
    let spent = 0;
    let income = 0;
    filtered.forEach((t) => (t.type === 'income' ? (income += t.amount) : (spent += t.amount)));
    return { spent, income, net: income - spent };
  }, [filtered]);

  const activeFilters = [cat, method, type].filter((v) => v !== 'all').length + (sort !== 'newest' ? 1 : 0);
  const isFiltered = activeFilters > 0 || preset !== 'all' || search.trim() !== '';

  const clearAll = () => {
    setSearch('');
    setPreset('all');
    setFrom('');
    setTo('');
    setCat('all');
    setMethod('all');
    setType('all');
    setSort('newest');
  };

  const selectCls = `${inputCls} py-2.5 text-sm`;

  return (
    <div className="space-y-3 p-4">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className={`${cardCls} col-span-2 p-4`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Net Balance</div>
          <div className={`mt-1 break-all text-3xl font-bold ${totals.net < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {money(totals.net, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {filtered.length} record{filtered.length === 1 ? '' : 's'} in this view
          </div>
        </div>
        <div className={`${cardCls} p-3`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Spent</div>
          <div className="mt-1 break-all text-lg font-bold text-rose-300">{money(totals.spent, currency)}</div>
        </div>
        <div className={`${cardCls} p-3`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Income</div>
          <div className="mt-1 break-all text-lg font-bold text-emerald-300">{money(totals.income, currency)}</div>
        </div>
      </div>

      {/* Search + filter toggle */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search note, amount, category..."
            className={`${inputCls} pl-10`}
            aria-label="Search records"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-500"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          aria-label="Filters"
          className={`relative flex w-12 items-center justify-center rounded-xl border ${
            showFilters ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300' : 'border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          <SlidersHorizontal size={20} />
          {activeFilters > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-slate-950">
              {activeFilters}
            </span>
          )}
        </button>
      </div>

      {/* Date presets */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {PRESETS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPreset(id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              preset === id
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-800 bg-slate-900 text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {preset === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-slate-500">
            Start date
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} mt-1`} />
          </label>
          <label className="text-xs text-slate-500">
            End date
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${inputCls} mt-1`} />
          </label>
        </div>
      )}

      {showFilters && (
        <div className={`${cardCls} grid grid-cols-2 gap-2 p-3`}>
          <label className="text-xs text-slate-500">
            Category
            <select value={cat} onChange={(e) => setCat(e.target.value)} className={`${selectCls} mt-1`}>
              <option value="all">All categories</option>
              {[...CATEGORIES, ...INCOME_CATEGORIES].map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-500">
            Payment method
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={`${selectCls} mt-1`}>
              <option value="all">All methods</option>
              {METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-500">
            Type
            <select value={type} onChange={(e) => setType(e.target.value)} className={`${selectCls} mt-1`}>
              <option value="all">All</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          <label className="text-xs text-slate-500">
            Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value)} className={`${selectCls} mt-1`}>
              {SORTS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {isFiltered && (
        <button type="button" onClick={clearAll} className="text-sm font-medium text-emerald-400">
          Clear all filters
        </button>
      )}

      {/* List */}
      {loading && txs.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading your records...</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-center text-slate-500">
          <Inbox size={40} className="mb-2" />
          <p className="text-sm">{txs.length === 0 ? 'No records yet. Add your first one from Home.' : 'No records match these filters.'}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.slice(0, limit).map((t) => {
            const c = getCategory(t.category);
            const Icon = c.icon;
            const isIncome = t.type === 'income';
            return (
              <li key={t.id} className={`${cardCls} flex items-center gap-3 p-3`}>
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${c.color}26`, color: c.color }}
                >
                  <Icon size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{t.note || c.label}</div>
                  <div className="truncate text-xs text-slate-500">
                    {t.isConstruction ? `${t.sourceLabel} · ` : t.note ? `${c.label} · ` : ''}
                    {getMethod(t.method).label} · {formatDateTime(t.date)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={`text-sm font-bold ${isIncome ? 'text-emerald-400' : 'text-rose-300'}`}>
                    {isIncome ? '+' : '-'}
                    {money(t.amount, currency)}
                  </div>
                  <div className="mt-1 flex justify-end gap-1">
                    {!t.isConstruction && <><button
                      type="button"
                      aria-label="Edit"
                      onClick={() => setEditing(t)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete"
                      onClick={() => setDeleting(t)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                    >
                      <Trash2 size={16} />
                    </button></>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + 60)}
          className="w-full rounded-xl border border-slate-800 py-3 text-sm font-medium text-slate-300"
        >
          Show more ({filtered.length - limit} left)
        </button>
      )}

      {editing && (
        <Modal title="Edit record" onClose={() => setEditing(null)}>
          <EntryForm
            initial={editing}
            currency={currency}
            submitLabel="Update record"
            onSubmit={(data) => {
              onUpdate(editing.id, data);
              setEditing(null);
            }}
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this record?"
          message={`${deleting.type === 'income' ? 'Income' : 'Expense'} of ${money(deleting.amount, currency)} (${getCategory(deleting.category).label}) on ${formatDateTime(deleting.date)}. This cannot be undone.`}
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            onDelete(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

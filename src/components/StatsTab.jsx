import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileJson, Upload } from 'lucide-react';
import { getCategory, getMethod } from '../constants';
import { buildBackup, parseBackup } from '../data';
import { cardCls, btnGhost } from './ui';
import ConfirmDialog from './ConfirmDialog';
import {
  downloadFile,
  monthKey,
  monthLabel,
  money,
  pad,
  shiftMonth,
  toCsv,
  toDateInput,
} from '../utils';

export default function StatsTab({ txs, currency, onRestore, showToast }) {
  const [month, setMonth] = useState(monthKey(Date.now()));
  const [kind, setKind] = useState('expense');
  const [pendingRestore, setPendingRestore] = useState(null);
  const fileRef = useRef(null);

  const isCurrentMonth = month >= monthKey(Date.now());
  const monthTxs = useMemo(() => txs.filter((t) => monthKey(t.date) === month), [txs, month]);

  const totals = useMemo(() => {
    let spent = 0;
    let income = 0;
    monthTxs.forEach((t) => (t.type === 'income' ? (income += t.amount) : (spent += t.amount)));
    return { spent, income };
  }, [monthTxs]);

  const breakdown = useMemo(() => {
    const map = {};
    let total = 0;
    monthTxs
      .filter((t) => t.type === kind)
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
        total += t.amount;
      });
    const rows = Object.entries(map)
      .map(([id, amt]) => ({ cat: getCategory(id), amt, pct: total ? (amt / total) * 100 : 0 }))
      .sort((a, b) => b.amt - a.amt);
    return { total, rows };
  }, [monthTxs, kind]);

  const exportCsv = (list, label) => {
    if (!list.length) {
      showToast('Nothing to export yet', 'info');
      return;
    }
    const header = ['Date', 'Time', 'Type', 'Category', 'Payment Method', 'Amount', 'Note'];
    const rows = [...list]
      .sort((a, b) => a.date - b.date)
      .map((t) => {
        const d = new Date(t.date);
        return [
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
          `${pad(d.getHours())}:${pad(d.getMinutes())}`,
          t.type === 'income' ? 'Income' : 'Expense',
          getCategory(t.category).label,
          getMethod(t.method).label,
          t.amount,
          t.note || '',
        ];
      });
    downloadFile(`personal-diary-${label}.csv`, toCsv([header, ...rows]), 'text/csv;charset=utf-8');
    showToast('CSV exported');
  };

  const exportJson = () => {
    if (!txs.length) {
      showToast('Nothing to back up yet', 'info');
      return;
    }
    downloadFile(
      `personal-diary-backup-${toDateInput(Date.now())}.json`,
      JSON.stringify(buildBackup(txs, currency), null, 2),
      'application/json'
    );
    showToast('Backup exported');
  };

  const onFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const res = parseBackup(await file.text());
      if (!res.items.length) throw new Error('No valid records found in that file.');
      setPendingRestore(res);
    } catch (err) {
      showToast(err instanceof SyntaxError ? 'That file is not valid JSON.' : err.message || 'Could not read that file', 'error');
    }
  };

  return (
    <div className="space-y-4 p-4">
      {/* Month selector */}
      <div className={`${cardCls} flex items-center justify-between p-2`}>
        <button type="button" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m, -1))} className="rounded-xl p-2.5 text-slate-300 hover:bg-slate-800">
          <ChevronLeft size={22} />
        </button>
        <div className="text-base font-semibold">{monthLabel(month)}</div>
        <button
          type="button"
          aria-label="Next month"
          disabled={isCurrentMonth}
          onClick={() => setMonth((m) => shiftMonth(m, 1))}
          className="rounded-xl p-2.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
        >
          <ChevronRight size={22} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={`${cardCls} p-3`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Spent</div>
          <div className="mt-1 break-all text-lg font-bold text-rose-300">{money(totals.spent, currency)}</div>
        </div>
        <div className={`${cardCls} p-3`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Income</div>
          <div className="mt-1 break-all text-lg font-bold text-emerald-300">{money(totals.income, currency)}</div>
        </div>
      </div>

      {/* Breakdown */}
      <div className={`${cardCls} p-4`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">Category breakdown</h2>
          <div className="flex gap-1 rounded-xl bg-slate-800 p-1 text-xs font-semibold">
            {[
              ['expense', 'Expenses'],
              ['income', 'Income'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setKind(id)}
                className={`rounded-lg px-3 py-1.5 ${kind === id ? 'bg-slate-600 text-white' : 'text-slate-400'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {breakdown.rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No {kind} records for this month.</p>
        ) : (
          <ul className="space-y-4">
            {breakdown.rows.map(({ cat, amt, pct }) => {
              const Icon = cat.icon;
              return (
                <li key={cat.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon size={16} style={{ color: cat.color }} />
                      <span className="truncate font-medium">{cat.label}</span>
                    </span>
                    <span className="shrink-0 text-slate-300">
                      {money(amt, currency)} <span className="text-slate-500">· {pct.toFixed(1)}%</span>
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {breakdown.rows.length > 0 && (
          <div className="mt-4 flex justify-between border-t border-slate-800 pt-3 text-sm">
            <span className="text-slate-400">Total {kind === 'expense' ? 'spent' : 'income'}</span>
            <span className="font-bold">{money(breakdown.total, currency)}</span>
          </div>
        )}
      </div>

      {/* Backup */}
      <div className={`${cardCls} space-y-3 p-4`}>
        <h2 className="font-semibold">Export & backup</h2>
        <p className="text-xs text-slate-500">
          CSV opens in Excel or Google Sheets. The JSON backup contains every record and can be restored any time.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={btnGhost} onClick={() => exportCsv(monthTxs, month)}>
            <FileSpreadsheet size={16} /> CSV (this month)
          </button>
          <button type="button" className={btnGhost} onClick={() => exportCsv(txs, `all-${toDateInput(Date.now())}`)}>
            <FileSpreadsheet size={16} /> CSV (all)
          </button>
          <button type="button" className={btnGhost} onClick={exportJson}>
            <FileJson size={16} /> JSON backup
          </button>
          <button type="button" className={btnGhost} onClick={() => fileRef.current && fileRef.current.click()}>
            <Upload size={16} /> Restore JSON
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
      </div>

      {pendingRestore && (
        <ConfirmDialog
          title="Restore from backup?"
          message={`${pendingRestore.items.length} record${pendingRestore.items.length === 1 ? '' : 's'} will be imported into this workspace${
            pendingRestore.skipped ? ` (${pendingRestore.skipped} invalid skipped)` : ''
          }. Records with the same ID are overwritten; everything else is kept.`}
          confirmLabel="Restore"
          onCancel={() => setPendingRestore(null)}
          onConfirm={() => {
            onRestore(pendingRestore.items);
            setPendingRestore(null);
          }}
        />
      )}
    </div>
  );
}

import { useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { CATEGORIES, INCOME_CATEGORIES, METHODS } from '../constants';
import { fromLocalInput, toLocalInput } from '../utils';
import { inputCls } from './ui';

export default function EntryForm({ initial, currency, onSubmit, submitLabel = 'Save', resetAfter = false }) {
  const [type, setType] = useState(initial?.type || 'expense');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [category, setCategory] = useState(() => initial?.type === 'income' ? (INCOME_CATEGORIES.some((item) => item.id === initial.category) ? initial.category : 'salary') : (initial?.category || 'food'));
  const [method, setMethod] = useState(initial?.method || 'cash');
  const [dateStr, setDateStr] = useState(() => toLocalInput(initial?.date || Date.now()));
  const [note, setNote] = useState(initial?.note || '');
  const [error, setError] = useState('');

  const isExpense = type === 'expense';
  const categories = isExpense ? CATEGORIES : INCOME_CATEGORIES;

  const changeType = (nextType) => {
    setType(nextType);
    const nextCategories = nextType === 'expense' ? CATEGORIES : INCOME_CATEGORIES;
    if (!nextCategories.some((item) => item.id === category)) {
      setCategory(nextType === 'expense' ? 'food' : 'salary');
    }
  };

  const onAmount = (e) => {
    let v = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const dot = v.indexOf('.');
    if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    setAmount(v.slice(0, 12));
    setError('');
  };

  const submit = (e) => {
    e.preventDefault();
    const n = parseFloat(amount);
    if (!Number.isFinite(n) || n <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    onSubmit({
      type,
      amount: Math.round(n * 100) / 100,
      category,
      method,
      note: note.trim(),
      date: fromLocalInput(dateStr),
    });
    if (resetAfter) {
      setAmount('');
      setNote('');
      setDateStr(toLocalInput(Date.now()));
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {/* Expense / Income toggle */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-800 p-1">
        <button
          type="button"
          onClick={() => changeType('expense')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
            isExpense ? 'bg-rose-500 text-white' : 'text-slate-400'
          }`}
        >
          <ArrowUpCircle size={18} /> Expense
        </button>
        <button
          type="button"
          onClick={() => changeType('income')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
            !isExpense ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
          }`}
        >
          <ArrowDownCircle size={18} /> Income
        </button>
      </div>

      {/* Amount */}
      <div className="text-center">
        <div className="text-sm font-medium text-slate-400">{currency}</div>
        <input
          value={amount}
          onChange={onAmount}
          inputMode="decimal"
          placeholder="0"
          aria-label="Amount"
          className={`w-full bg-transparent text-center text-5xl font-bold placeholder:text-slate-700 focus:outline-none ${
            isExpense ? 'text-rose-300' : 'text-emerald-300'
          }`}
        />
        {error && <p className="mt-1 text-sm text-rose-400">{error}</p>}
      </div>

      {/* Category */}
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">Category</label>
        <div className="grid grid-cols-3 gap-2">
          {categories.map((c) => {
            const Icon = c.icon;
            const active = category === c.id;
            return (
              <button
                type="button"
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-center text-[11px] font-medium leading-tight transition ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                <Icon size={20} style={{ color: c.color }} />
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Payment method */}
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Payment method
        </label>
        <div className="grid grid-cols-2 gap-2">
          {METHODS.map((m) => {
            const Icon = m.icon;
            const active = method === m.id;
            return (
              <button
                type="button"
                key={m.id}
                onClick={() => setMethod(m.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                <Icon size={18} className="shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{m.label}</span>
                  {m.sub && <span className="block truncate text-[10px] text-slate-500">{m.sub}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Date & time */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Date & time</label>
          <button
            type="button"
            className="text-xs font-medium text-emerald-400"
            onClick={() => setDateStr(toLocalInput(Date.now()))}
          >
            Set to now
          </button>
        </div>
        <input
          type="datetime-local"
          value={dateStr}
          onChange={(e) => setDateStr(e.target.value)}
          className={inputCls}
        />
      </div>

      {/* Note */}
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Note (optional)
        </label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="e.g. Lunch with friends"
          className={inputCls}
        />
      </div>

      <button
        type="submit"
        className={`w-full rounded-2xl py-4 text-base font-bold transition active:scale-[.98] ${
          isExpense ? 'bg-rose-500 text-white hover:bg-rose-400' : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
        }`}
      >
        {submitLabel}
      </button>
    </form>
  );
}

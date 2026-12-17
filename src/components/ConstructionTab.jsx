import { useMemo, useState } from 'react';
import { Building2, Plus, Wallet, CircleDollarSign, ChevronDown, ChevronUp } from 'lucide-react';
import { money, toLocalInput, fromLocalInput, formatDateTime } from '../utils';
import { inputCls, cardCls, btnPrimary, btnGhost } from './ui';

const KINDS = [
  ['contractor', 'Main Contractor'],
  ['supplier', 'Material Supplier'],
  ['guard', 'Guard Salary'],
  ['labour', 'Labour Wages'],
  ['other', 'Other Construction Expense'],
];
const CATEGORIES = ['Contractor Payment', 'Materials', 'Electrical', 'Plumbing', 'Woodwork', 'Transportation', 'Machinery', 'Guard Salary', 'Labour Wages', 'Miscellaneous'];

export default function ConstructionTab({ currency, obligations, payments, onAddObligation, onAddPayment }) {
  const [kind, setKind] = useState('supplier');
  const [title, setTitle] = useState('');
  const [party, setParty] = useState('');
  const [category, setCategory] = useState('Materials');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => toLocalInput(Date.now()));
  const [note, setNote] = useState('');
  const [expanded, setExpanded] = useState('');
  const [paymentDraft, setPaymentDraft] = useState({});
  const [error, setError] = useState('');

  const rows = useMemo(() => obligations.map((item) => {
    const itemPayments = payments.filter((p) => p.obligationId === item.id);
    const paid = itemPayments.reduce((sum, p) => sum + p.amount, 0);
    return { ...item, itemPayments: itemPayments.sort((a,b) => b.date-a.date), paid, balance: Math.max(0, item.totalAmount-paid) };
  }).sort((a,b) => b.date-a.date), [obligations, payments]);

  const totals = rows.reduce((s, r) => ({ total: s.total+r.totalAmount, paid: s.paid+r.paid, balance: s.balance+r.balance }), {total:0,paid:0,balance:0});

  const submitObligation = (e) => {
    e.preventDefault();
    const value = Number(amount);
    if (!title.trim() || !Number.isFinite(value) || value <= 0) {
      setError('Enter a description and an amount greater than zero.');
      return;
    }
    onAddObligation({
      kind, title: title.trim(), counterparty: party.trim(), category,
      totalAmount: Math.round(value*100)/100, date: fromLocalInput(date),
      note: note.trim(),
    });
    setTitle(''); setParty(''); setAmount(''); setNote(''); setDate(toLocalInput(Date.now())); setError('');
  };

  const submitPayment = (e, row) => {
    e.preventDefault();
    const draft = paymentDraft[row.id] || {};
    const value = Number(draft.amount);
    if (!Number.isFinite(value) || value <= 0 || value > row.balance) return;
    onAddPayment({
      obligationId: row.id, amount: Math.round(value*100)/100,
      date: draft.date ? fromLocalInput(draft.date) : Date.now(),
      method: draft.method || 'cash', note: (draft.note || '').trim(),
    });
    setPaymentDraft((s) => ({ ...s, [row.id]: { amount: '', note: '' } }));
  };

  return <div className="space-y-4 p-4">
    <div className="flex items-center gap-2"><Building2 className="text-emerald-400" size={21}/><div><h2 className="text-lg font-bold">Construction Expenses</h2><p className="text-xs text-slate-500">Track purchases, installments and outstanding balances.</p></div></div>
    <div className="grid grid-cols-3 gap-2">
      <div className={cardCls+' p-3'}><p className="text-[10px] uppercase text-slate-500">Committed</p><p className="mt-1 break-all text-sm font-bold">{money(totals.total,currency)}</p></div>
      <div className={cardCls+' p-3'}><p className="text-[10px] uppercase text-slate-500">Paid</p><p className="mt-1 break-all text-sm font-bold text-emerald-300">{money(totals.paid,currency)}</p></div>
      <div className={cardCls+' p-3'}><p className="text-[10px] uppercase text-slate-500">Outstanding</p><p className="mt-1 break-all text-sm font-bold text-amber-300">{money(totals.balance,currency)}</p></div>
    </div>

    <section className={cardCls+' p-4'}>
      <h3 className="mb-3 flex items-center gap-2 font-semibold"><Plus size={17}/> Add construction expense</h3>
      <form onSubmit={submitObligation} className="space-y-3">
        <label className="block text-xs text-slate-400">Expense type<select className={inputCls+' mt-1'} value={kind} onChange={e=>{setKind(e.target.value); if(e.target.value==='guard')setCategory('Guard Salary'); else if(e.target.value==='labour')setCategory('Labour Wages'); else if(e.target.value==='contractor')setCategory('Contractor Payment'); else if(e.target.value==='supplier')setCategory('Materials');}}>{KINDS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label className="block text-xs text-slate-400">Description / purchase details<input className={inputCls+' mt-1'} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Cement purchase, monthly guard salary" maxLength={120}/></label>
        <label className="block text-xs text-slate-400">Supplier / contractor / person (optional)<input className={inputCls+' mt-1'} value={party} onChange={e=>setParty(e.target.value)} placeholder="Name or company" maxLength={120}/></label>
        <label className="block text-xs text-slate-400">Category<select className={inputCls+' mt-1'} value={category} onChange={e=>setCategory(e.target.value)}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
        <label className="block text-xs text-slate-400">Total purchase / agreed amount<input className={inputCls+' mt-1'} type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00"/></label>
        <label className="block text-xs text-slate-400">Date<input className={inputCls+' mt-1'} type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label>
        <label className="block text-xs text-slate-400">Notes (optional)<input className={inputCls+' mt-1'} value={note} onChange={e=>setNote(e.target.value)} placeholder="Invoice number, details, etc." maxLength={300}/></label>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button className={btnPrimary+' w-full'}>Save construction expense</button>
      </form>
    </section>

    <div className="flex items-center justify-between"><h3 className="font-semibold">Contractor, supplier & expense ledger</h3><span className="text-xs text-slate-500">{rows.length} records</span></div>
    {rows.length===0 ? <div className={cardCls+' p-6 text-center text-sm text-slate-500'}>No construction expenses recorded yet.</div> : rows.map(row=><section key={row.id} className={cardCls+' overflow-hidden'}>
      <button type="button" className="flex w-full items-center justify-between gap-3 p-4 text-left" onClick={()=>setExpanded(expanded===row.id?'':row.id)}>
        <div className="min-w-0 flex-1"><div className="truncate font-semibold">{row.title}</div><div className="mt-1 truncate text-xs text-slate-500">{row.counterparty || KINDS.find(k=>k[0]===row.kind)?.[1]} · {row.category}</div><div className="mt-2 text-xs text-slate-400">Total {money(row.totalAmount,currency)} · Paid {money(row.paid,currency)}</div></div>
        <div className="text-right"><div className="text-sm font-bold text-amber-300">{money(row.balance,currency)}</div><div className="text-[10px] uppercase text-slate-500">Balance</div>{expanded===row.id?<ChevronUp size={17} className="ml-auto mt-1"/>:<ChevronDown size={17} className="ml-auto mt-1"/>}</div>
      </button>
      {expanded===row.id && <div className="space-y-3 border-t border-slate-800 p-4">
        <div className="flex justify-between text-xs text-slate-500"><span>Recorded {formatDateTime(row.date)}</span><span>{row.itemPayments.length} installment(s)</span></div>
        {row.itemPayments.map(p=><div key={p.id} className="flex justify-between border-b border-slate-800 pb-2 text-sm"><span className="text-slate-400">{formatDateTime(p.date)} · {p.method}</span><b className="text-emerald-300">{money(p.amount,currency)}</b></div>)}
        {row.balance>0 && <form onSubmit={e=>submitPayment(e,row)} className="space-y-2 rounded-xl bg-slate-800/70 p-3">
          <div className="flex items-center gap-2 text-sm font-semibold"><Wallet size={16}/> Record an installment</div>
          <input className={inputCls} type="number" min="0.01" max={row.balance} step="0.01" placeholder={'Amount (up to '+row.balance+')'} value={paymentDraft[row.id]?.amount||''} onChange={e=>setPaymentDraft(s=>({...s,[row.id]:{...s[row.id],amount:e.target.value}}))}/>
          <div className="grid grid-cols-2 gap-2"><select className={inputCls} value={paymentDraft[row.id]?.method||'cash'} onChange={e=>setPaymentDraft(s=>({...s,[row.id]:{...s[row.id],method:e.target.value}}))}><option value="cash">Cash</option><option value="bank">Bank Transfer</option><option value="card">Card</option><option value="wallet">Mobile Wallet</option></select><input className={inputCls} type="datetime-local" value={paymentDraft[row.id]?.date||''} onChange={e=>setPaymentDraft(s=>({...s,[row.id]:{...s[row.id],date:e.target.value}}))}/></div>
          <input className={inputCls} placeholder="Payment note (optional)" value={paymentDraft[row.id]?.note||''} onChange={e=>setPaymentDraft(s=>({...s,[row.id]:{...s[row.id],note:e.target.value}}))}/>
          <button className={btnGhost+' w-full'}><CircleDollarSign size={16}/> Save installment</button>
        </form>}
        {row.balance===0 && <p className="text-sm font-semibold text-emerald-300">Fully paid</p>}
      </div>}
    </section>)}
  </div>;
}

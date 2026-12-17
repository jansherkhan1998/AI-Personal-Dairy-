import { useMemo, useState } from 'react';
import { Target, PiggyBank, Repeat, Plus, CheckCircle2, Trash2 } from 'lucide-react';
import { CATEGORIES, METHODS } from '../constants';
import { money, monthKey, monthLabel } from '../utils';
import { cardCls, inputCls, btnGhost, btnPrimary } from './ui';

const today = () => new Date().toISOString().slice(0, 10);
const nextDate = (value, interval) => {
  const d = new Date(value);
  if (interval === 'weekly') d.setDate(d.getDate() + 7);
  else if (interval === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.getTime();
};

export default function PlanningTab({ currency, txs, budgets, goals, recurring, onSaveBudget, onDeleteBudget, onSaveGoal, onContribute, onDeleteGoal, onSaveRecurring, onRecordRecurring, onDeleteRecurring }) {
  const [budgetCategory, setBudgetCategory] = useState(CATEGORIES[0].id);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalContribution, setGoalContribution] = useState({});
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billCategory, setBillCategory] = useState('bills');
  const [billInterval, setBillInterval] = useState('monthly');
  const [billDate, setBillDate] = useState(today());
  const month = monthKey(Date.now());
  const monthBudgets = budgets.filter((b) => b.month === month).map((b) => ({ ...b, spent: txs.filter(t => t.type === 'expense' && t.category === b.category && monthKey(t.date) === month).reduce((sum, t) => sum + Number(t.amount || 0), 0) }));

  const saveBudget = (e) => {
    e.preventDefault();
    const amount = Number(budgetAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    onSaveBudget({ category: budgetCategory, month, amount: Math.round(amount * 100) / 100 });
    setBudgetAmount('');
  };
  const saveGoal = (e) => {
    e.preventDefault();
    const target = Number(goalTarget);
    if (!goalTitle.trim() || !Number.isFinite(target) || target <= 0) return;
    onSaveGoal({ title: goalTitle.trim(), target: Math.round(target * 100) / 100, saved: 0 });
    setGoalTitle(''); setGoalTarget('');
  };
  const saveBill = (e) => {
    e.preventDefault();
    const amount = Number(billAmount);
    if (!billTitle.trim() || !Number.isFinite(amount) || amount <= 0 || !billDate) return;
    onSaveRecurring({ title: billTitle.trim(), amount: Math.round(amount * 100) / 100, category: billCategory, method: 'cash', interval: billInterval, nextDueAt: new Date(billDate + 'T12:00:00').getTime(), active: true });
    setBillTitle(''); setBillAmount('');
  };

  return <div className="space-y-4 p-4">
    <div><h2 className="text-lg font-bold">Financial planning</h2><p className="text-xs text-slate-500">Budgets, savings targets and recurring bill reminders. No existing records are changed.</p></div>
    <section className={cardCls + ' space-y-3 p-4'}>
      <div className="flex items-center gap-2"><Target size={18} className="text-emerald-400"/><h3 className="font-semibold">Monthly category budgets</h3></div>
      <p className="text-xs text-slate-500">{monthLabel(month)} · Spending progress updates from your expense records.</p>
      <form onSubmit={saveBudget} className="space-y-2">
        <select className={inputCls} value={budgetCategory} onChange={e=>setBudgetCategory(e.target.value)}>{CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select>
        <input className={inputCls} type="number" min="0.01" step="0.01" required value={budgetAmount} onChange={e=>setBudgetAmount(e.target.value)} placeholder="Monthly limit"/>
        <button className={btnPrimary + ' w-full'}><Plus size={16}/> Save monthly budget</button>
      </form>
      {!monthBudgets.length && <p className="py-3 text-center text-xs text-slate-500">No budgets set for this month.</p>}
      {monthBudgets.map(b=>{
        const spent = b.spent || 0;
        const pct = b.amount > 0 ? spent / b.amount * 100 : 0;
        const cat = CATEGORIES.find(c=>c.id===b.category);
        return <div key={b.id} className="space-y-2 border-t border-slate-800 pt-3">
          <div className="flex justify-between gap-2 text-sm"><b>{cat?.label || b.category}</b><span className="text-slate-400">{money(spent,currency)} / {money(b.amount,currency)}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className={'h-full rounded-full ' + (pct>=100?'bg-rose-500':'bg-emerald-500')} style={{width:Math.min(100,pct)+'%'}}/></div>
          <div className="flex justify-between text-xs text-slate-500"><span>{pct.toFixed(0)}% used</span><span>{pct>100?'Over budget by '+money(spent-b.amount,currency):money(b.amount-spent,currency)+' remaining'}</span></div>
          <button type="button" onClick={()=>onDeleteBudget(b.id)} className="text-xs text-rose-300">Remove budget</button>
        </div>;
      })}
    </section>

    <section className={cardCls + ' space-y-3 p-4'}>
      <div className="flex items-center gap-2"><PiggyBank size={18} className="text-emerald-400"/><h3 className="font-semibold">Savings goals</h3></div>
      <form onSubmit={saveGoal} className="space-y-2">
        <input className={inputCls} required maxLength={80} value={goalTitle} onChange={e=>setGoalTitle(e.target.value)} placeholder="Goal name (e.g. Emergency fund)"/>
        <input className={inputCls} type="number" min="0.01" step="0.01" required value={goalTarget} onChange={e=>setGoalTarget(e.target.value)} placeholder="Target amount"/>
        <button className={btnGhost + ' w-full'}><Plus size={16}/> Create savings goal</button>
      </form>
      {!goals.length && <p className="py-3 text-center text-xs text-slate-500">No savings goals yet.</p>}
      {goals.map(g=>{
        const pct=g.target>0?g.saved/g.target*100:0;
        return <div key={g.id} className="space-y-2 border-t border-slate-800 pt-3">
          <div className="flex justify-between gap-2 text-sm"><b>{g.title}</b><span className="text-slate-400">{money(g.saved,currency)} / {money(g.target,currency)}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-500" style={{width:Math.min(100,pct)+'%'}}/></div>
          <form className="flex gap-2" onSubmit={e=>{e.preventDefault();const n=Number(goalContribution[g.id]);if(n>0){onContribute(g.id,n);setGoalContribution(s=>({...s,[g.id]:''}));}}}>
            <input className={inputCls+' min-w-0 flex-1'} type="number" min="0.01" step="0.01" value={goalContribution[g.id]||''} onChange={e=>setGoalContribution(s=>({...s,[g.id]:e.target.value}))} placeholder="Add savings"/>
            <button className={btnGhost}>Add</button>
          </form>
          <div className="flex justify-between text-xs text-slate-500"><span>{Math.min(100,pct).toFixed(0)}% achieved</span><button type="button" onClick={()=>onDeleteGoal(g.id)} className="text-rose-300">Delete goal</button></div>
        </div>;
      })}
    </section>

    <section className={cardCls + ' space-y-3 p-4'}>
      <div className="flex items-center gap-2"><Repeat size={18} className="text-emerald-400"/><h3 className="font-semibold">Recurring bills & reminders</h3></div>
      <p className="text-xs text-slate-500">Set regular bills and due dates. The app will not create transactions automatically; choose Record when you have actually paid.</p>
      <form onSubmit={saveBill} className="space-y-2">
        <input className={inputCls} required maxLength={80} value={billTitle} onChange={e=>setBillTitle(e.target.value)} placeholder="Bill name (e.g. Internet)"/>
        <input className={inputCls} type="number" min="0.01" step="0.01" required value={billAmount} onChange={e=>setBillAmount(e.target.value)} placeholder="Expected amount"/>
        <select className={inputCls} value={billCategory} onChange={e=>setBillCategory(e.target.value)}>{CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select>
        <select className={inputCls} value={billInterval} onChange={e=>setBillInterval(e.target.value)}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select>
        <label className="block text-xs text-slate-400">Next due date<input className={inputCls+' mt-1'} type="date" required value={billDate} onChange={e=>setBillDate(e.target.value)}/></label>
        <button className={btnGhost+' w-full'}><Plus size={16}/> Add recurring reminder</button>
      </form>
      {!recurring.length && <p className="py-3 text-center text-xs text-slate-500">No recurring reminders yet.</p>}
      {recurring.map(r=><div key={r.id} className="flex items-center justify-between gap-3 border-t border-slate-800 pt-3">
        <div className="min-w-0"><b className="block truncate text-sm">{r.title}</b><span className="text-xs text-slate-500">{money(r.amount,currency)} · {r.interval} · Due {new Date(r.nextDueAt).toLocaleDateString()}</span></div>
        <div className="flex shrink-0 gap-2"><button type="button" title="Record payment" onClick={()=>onRecordRecurring(r.id)} className="rounded-lg bg-emerald-600/15 p-2 text-emerald-300"><CheckCircle2 size={17}/></button><button type="button" title="Delete reminder" onClick={()=>onDeleteRecurring(r.id)} className="rounded-lg bg-rose-500/10 p-2 text-rose-300"><Trash2 size={17}/></button></div>
      </div>)}
    </section>
  </div>;
}

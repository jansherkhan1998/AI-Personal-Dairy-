import { useMemo, useState } from 'react';
import { Bot, Send, Sparkles, User, Trash2, LoaderCircle } from 'lucide-react';
import { auth } from '../auth';
import { getCategory } from '../constants';
import { money, monthKey } from '../utils';
import { cardCls, inputCls, btnGhost } from './ui';

const SUGGESTIONS = [
  'Summarize my income and expenses this month.',
  'Which expense categories cost me the most?',
  'Explain my outstanding construction payments.',
  'How can I use the features in this diary?',
];

function makeContext(txs, obligations, payments, currency) {
  const now = new Date();
  const currentMonth = monthKey(Date.now());
  const monthRows = txs.filter((t) => monthKey(t.date) === currentMonth);
  const sum = (rows, type) => rows.filter((t) => t.type === type).reduce((total, t) => total + Number(t.amount || 0), 0);
  const categoryTotals = {};
  monthRows.filter((t) => t.type === 'expense').forEach((t) => {
    const label = getCategory(t.category)?.label || t.category || 'Other';
    categoryTotals[label] = (categoryTotals[label] || 0) + Number(t.amount || 0);
  });
  const categories = Object.entries(categoryTotals).sort((a,b) => b[1]-a[1]).map(([name, amount]) => `${name}: ${money(amount,currency)}`).join('\n') || 'No expense records this month.';
  const paidByObligation = {};
  payments.forEach((p) => { paidByObligation[p.obligationId] = (paidByObligation[p.obligationId] || 0) + Number(p.amount || 0); });
  const construction = obligations.map((o) => {
    const paid = paidByObligation[o.id] || 0;
    return { title: o.title, type: o.kind, total: Number(o.totalAmount || 0), paid, balance: Math.max(0, Number(o.totalAmount || 0) - paid) };
  });
  const recent = [...txs].sort((a,b) => b.date-a.date).slice(0, 15).map((t) => ({
    date: new Date(t.date).toLocaleDateString(),
    type: t.type,
    category: getCategory(t.category)?.label || t.category,
    amount: Number(t.amount || 0),
  }));
  return [
    `Currency: ${currency}`,
    `Summary date: ${now.toLocaleDateString()}`,
    `All-time transaction count: ${txs.length}`,
    `This-month income: ${money(sum(monthRows,'income'),currency)}`,
    `This-month expenses: ${money(sum(monthRows,'expense'),currency)}`,
    `This-month net (income minus expenses): ${money(sum(monthRows,'income')-sum(monthRows,'expense'),currency)}`,
    `This-month expense breakdown:\n${categories}`,
    `Recent transactions (latest 15; notes omitted):\n${JSON.stringify(recent)}`,
    `Construction obligations: ${construction.length}`,
    `Construction committed total: ${money(construction.reduce((s,o)=>s+o.total,0),currency)}`,
    `Construction paid total: ${money(construction.reduce((s,o)=>s+o.paid,0),currency)}`,
    `Construction outstanding total: ${money(construction.reduce((s,o)=>s+o.balance,0),currency)}`,
    `Construction details:\n${JSON.stringify(construction.slice(0,50))}`,
  ].join('\n\n');
}

export default function AssistantTab({ workspace, txs, obligations, payments, currency }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const context = useMemo(() => makeContext(txs, obligations, payments, currency), [txs, obligations, payments, currency]);

  const send = async (text) => {
    const prompt = text.trim();
    if (!prompt || busy) return;
    const next = [...messages, { role: 'user', content: prompt }];
    setMessages(next);
    setDraft('');
    setBusy(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Your session has expired. Please sign in again.');
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ workspaceId: workspace, messages: next.slice(-12), context }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not get an AI response.');
      setMessages((current) => [...current, { role: 'assistant', content: data.answer }]);
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', content: `Sorry, I couldn't answer that: ${error.message}` }]);
    } finally { setBusy(false); }
  };

  return <div className="flex h-full min-h-0 flex-col gap-3 p-4">
    <div className="flex items-center gap-2"><div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-300"><Bot size={21}/></div><div><h2 className="text-lg font-bold">Diary AI Assistant</h2><p className="text-xs text-slate-500">Ask about your diary and construction ledger</p></div></div>
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-2">
      {messages.length === 0 ? <div className={`${cardCls} space-y-3 p-4`}>
        <div className="flex items-center gap-2 text-sm font-semibold"><Sparkles size={17} className="text-emerald-400"/> What can I help with?</div>
        <p className="text-xs leading-relaxed text-slate-400">I can summarize the records currently loaded in your workspace, explain spending patterns and help with construction balances. Your transaction notes are not sent to the AI service.</p>
        {SUGGESTIONS.map((s) => <button key={s} type="button" disabled={busy} onClick={() => send(s)} className={`${btnGhost} w-full justify-start text-left text-xs`}>{s}</button>)}
      </div> : messages.map((m,i) => <div key={i} className={`flex gap-2 ${m.role==='user'?'justify-end':''}`}>
        {m.role==='assistant' && <div className="mt-1 rounded-lg bg-emerald-500/10 p-1.5 text-emerald-300"><Bot size={16}/></div>}
        <div className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2.5 text-sm leading-relaxed ${m.role==='user'?'bg-emerald-700 text-white':'border border-slate-800 bg-slate-900 text-slate-200'}`}>{m.content}</div>
        {m.role==='user' && <div className="mt-1 rounded-lg bg-slate-800 p-1.5 text-slate-300"><User size={16}/></div>}
      </div>)}
      {busy && <div className="flex items-center gap-2 text-xs text-emerald-300"><LoaderCircle size={15} className="animate-spin"/> Thinking…</div>}
    </div>
    <form onSubmit={(e)=>{e.preventDefault();send(draft);}} className="flex items-center gap-2 border-t border-slate-800 pt-3">
      <input className={inputCls+' min-w-0 flex-1'} value={draft} onChange={(e)=>setDraft(e.target.value)} placeholder="Ask about your diary…" maxLength={1000} disabled={busy}/>
      <button type="submit" disabled={busy || !draft.trim()} aria-label="Send message" className="rounded-xl bg-emerald-600 p-3 text-white disabled:opacity-40"><Send size={18}/></button>
      <button type="button" disabled={busy || !messages.length} onClick={()=>setMessages([])} aria-label="Clear chat" className="rounded-xl border border-slate-700 p-3 text-slate-400 disabled:opacity-40"><Trash2 size={18}/></button>
    </form>
    <p className="text-center text-[10px] text-slate-600">AI can make mistakes. Verify important totals against your records.</p>
  </div>;
}

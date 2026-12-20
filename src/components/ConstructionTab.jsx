import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Plus, Pencil, Archive, Trash2, Search, Settings2, Wallet, X, Check } from 'lucide-react';
import { money, toLocalInput, fromLocalInput, formatDateTime } from '../utils';
import { inputCls, cardCls, btnPrimary, btnGhost } from './ui';

const DEFAULTS = [
  ...[['floor','Ground Floor'],['floor','First Floor'],['floor','Top Floor']],
  ...['Block Masonry','Plaster','Cleaning','Hardcore','Electric Fitting','Plumbing Work'].map(name=>['contractorWork',name]),
  ...['Marble & Tiles','Electrical Materials','Woodwork','Aluminium Work','Glass Work','Steel Work','Cement & Bricks','Plumbing Materials','Transportation','Machinery','Labour Charges','Guard Salary','Miscellaneous'].map(name=>['otherCategory',name]),
];
const METHODS = [['cash','Cash'],['bank','Bank Transfer'],['card','Card'],['wallet','Mobile Wallet']];
const TABS = [['overall','Overall'],['contractors','Contractors'],['other','Other Expenses']];

export default function ConstructionTab({ currency, obligations=[], payments=[], options=[], entries=[], loading=false, onSaveOption, onSaveEntry, onDeleteEntry }) {
  const [tab,setTab]=useState('overall');
  const [selectedContractor,setSelectedContractor]=useState('');
  const [selectedFloor,setSelectedFloor]=useState('');
  const [selectedWork,setSelectedWork]=useState('');
  const [selectedOther,setSelectedOther]=useState('');
  const [showEntry,setShowEntry]=useState(false);
  const [showManage,setShowManage]=useState(false);
  const [optionType,setOptionType]=useState('contractor');
  const [optionName,setOptionName]=useState('');
  const [editingOption,setEditingOption]=useState(null);
  const [entryType,setEntryType]=useState('other');
  const [contractorId,setContractorId]=useState('');
  const [floorId,setFloorId]=useState('');
  const [categoryId,setCategoryId]=useState('');
  const [person,setPerson]=useState('');
  const [amount,setAmount]=useState('');
  const [date,setDate]=useState(()=>toLocalInput(Date.now()));
  const [method,setMethod]=useState('cash');
  const [description,setDescription]=useState('');
  const [note,setNote]=useState('');
  const [editingEntry,setEditingEntry]=useState(null);
  const [search,setSearch]=useState('');
  const seeded=useRef(false);

  useEffect(()=>{
    if(loading || options.length || seeded.current) return;
    seeded.current=true;
    DEFAULTS.forEach(([type,name],index)=>onSaveOption({id:'default-'+type+'-'+index,type,name,active:true}));
  },[loading,options.length,onSaveOption]);

  const active=(type)=>options.filter(o=>o.type===type && o.active!==false).sort((a,b)=>a.name.localeCompare(b.name));
  const contractors=active('contractor'), floors=active('floor'), workCats=active('contractorWork'), otherCats=active('otherCategory');
  const getOption=(id)=>options.find(o=>o.id===id);
  const legacyRows=useMemo(()=>{
    return payments.map(p=>{
      const obligation=obligations.find(o=>o.id===p.obligationId);
      if(!obligation) return null;
      return {...p,legacy:true,entryType:obligation.kind==='contractor'?'contractor':'other',label:obligation.title||obligation.category||'Older construction payment',person:obligation.counterparty||'—',categoryName:obligation.category||'Legacy category'};
    }).filter(Boolean);
  },[payments,obligations]);
  const rows=useMemo(()=>entries.map(e=>({
    ...e,
    contractorName:getOption(e.contractorId)?.name||e.contractorName||'Unknown contractor',
    floorName:getOption(e.floorId)?.name||e.floorName||'Unknown floor',
    categoryName:getOption(e.categoryId)?.name||e.categoryName||'Archived category',
  })).sort((a,b)=>b.date-a.date),[entries,options]);
  const visibleLegacy=legacyRows.filter(r=>tab==='overall'||(tab==='contractors'?r.entryType==='contractor':r.entryType==='other'));
  const visibleRows=rows.filter(r=>tab==='overall'||(tab==='contractors'?r.entryType==='contractor':r.entryType==='other'))
    .filter(r=>{
      if(tab==='contractors'){
        if(selectedContractor && r.contractorId!==selectedContractor) return false;
        if(selectedFloor && r.floorId!==selectedFloor) return false;
        if(selectedWork && r.categoryId!==selectedWork) return false;
      }
      if(tab==='other' && selectedOther && r.categoryId!==selectedOther) return false;
      const q=search.trim().toLowerCase();
      return !q || [r.contractorName,r.floorName,r.categoryName,r.person,r.description,r.note].join(' ').toLowerCase().includes(q) || String(r.amount).includes(q.replace(/,/g,''));
    });
  const totalNew=rows.reduce((s,r)=>s+r.amount,0);
  const totalLegacy=legacyRows.reduce((s,r)=>s+r.amount,0);
  const total=totalNew+totalLegacy;
  const contractorTotal=rows.filter(r=>r.entryType==='contractor').reduce((s,r)=>s+r.amount,0)+legacyRows.filter(r=>r.entryType==='contractor').reduce((s,r)=>s+r.amount,0);
  const otherTotal=total-contractorTotal;
  const viewTotal=visibleRows.reduce((s,r)=>s+r.amount,0)+visibleLegacy.reduce((s,r)=>s+r.amount,0);

  const resetEntry=()=>{
    setAmount('');setPerson('');setDescription('');setNote('');setDate(toLocalInput(Date.now()));setMethod('cash');setEditingEntry(null);
  };
  const openNewEntry=(type)=>{
    setEntryType(type);
    if(type==='contractor'){
      setContractorId(selectedContractor||contractors[0]?.id||'');
      setFloorId(selectedFloor||floors[0]?.id||'');
      setCategoryId(selectedWork||workCats[0]?.id||'');
    }else setCategoryId(selectedOther||otherCats[0]?.id||'');
    resetEntry();setShowEntry(true);
  };
  const openEdit=(entry)=>{
    setEditingEntry(entry.id);setEntryType(entry.entryType);setContractorId(entry.contractorId||'');setFloorId(entry.floorId||'');setCategoryId(entry.categoryId||'');
    setPerson(entry.person||'');setAmount(String(entry.amount));setDate(toLocalInput(entry.date));setMethod(entry.method||'cash');setDescription(entry.description||'');setNote(entry.note||'');setShowEntry(true);
  };
  const submitEntry=(e)=>{
    e.preventDefault();
    const value=Number(amount);
    if(!Number.isFinite(value)||value<=0||!date||!categoryId){return;}
    if(entryType==='contractor'&&(!contractorId||!floorId)) return;
    onSaveEntry({
      ...(editingEntry?{id:editingEntry}:{}),entryType,
      ...(entryType==='contractor'?{contractorId,floorId,contractorName:getOption(contractorId)?.name||'',floorName:getOption(floorId)?.name||''}:{}),
      categoryId,categoryName:getOption(categoryId)?.name||'',person:person.trim(),
      amount:Math.round(value*100)/100,date:fromLocalInput(date),method,description:description.trim(),note:note.trim(),
    });
    setShowEntry(false);resetEntry();
  };
  const saveOption=()=>{
    const name=optionName.trim();
    if(!name) return;
    onSaveOption({...(editingOption?{id:editingOption.id}:{}),type:editingOption?.type||optionType,name,active:true});
    setOptionName('');setEditingOption(null);
  };
  const beginRename=(option)=>{setEditingOption(option);setOptionName(option.name);setOptionType(option.type);};
  const archiveOption=(option)=>onSaveOption({...option,active:false});
  const currentRows=[...visibleRows,...visibleLegacy].sort((a,b)=>b.date-a.date);
  const selectedContractorName=getOption(selectedContractor)?.name;

  return <div className="space-y-4 p-4">
    <div className="flex items-center gap-2"><Building2 className="text-emerald-400" size={21}/><div><h2 className="text-lg font-bold">Construction</h2><p className="text-xs text-slate-500">A date-wise diary of every construction payment.</p></div></div>
    <div className="grid grid-cols-3 gap-2">
      <div className={cardCls+' p-3'}><p className="text-[10px] uppercase text-slate-500">Overall</p><p className="mt-1 break-all text-sm font-bold">{money(total,currency)}</p></div>
      <div className={cardCls+' p-3'}><p className="text-[10px] uppercase text-slate-500">Contractors</p><p className="mt-1 break-all text-sm font-bold">{money(contractorTotal,currency)}</p></div>
      <div className={cardCls+' p-3'}><p className="text-[10px] uppercase text-slate-500">Other</p><p className="mt-1 break-all text-sm font-bold">{money(otherTotal,currency)}</p></div>
    </div>
    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900 p-1">
      {TABS.map(([id,label])=><button key={id} type="button" onClick={()=>{setTab(id);setSearch('');}} className={'rounded-lg px-2 py-2 text-xs font-semibold '+(tab===id?'bg-emerald-500 text-slate-950':'text-slate-400')}>{label}</button>)}
    </div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={btnPrimary+' flex-1'} onClick={()=>openNewEntry(tab==='contractors'?'contractor':'other')}><Plus size={16}/> Add payment</button>
      <button type="button" className={btnGhost} onClick={()=>{setShowManage(v=>!v);setEditingOption(null);setOptionName('');}}><Settings2 size={16}/> Customize</button>
    </div>

    {showManage&&<section className={cardCls+' space-y-3 p-4'}>
      <div className="flex items-center justify-between"><h3 className="font-semibold">Customize construction lists</h3><button type="button" onClick={()=>setShowManage(false)} aria-label="Close"><X size={18}/></button></div>
      <p className="text-xs text-slate-500">Add or rename items here. They become available in Add Payment. Archived items stay attached to old payments.</p>
      <div className="grid grid-cols-2 gap-2">
        <select className={inputCls} value={optionType} onChange={e=>setOptionType(e.target.value)} disabled={!!editingOption}>
          <option value="contractor">Contractor</option><option value="floor">Floor</option><option value="contractorWork">Contractor work category</option><option value="otherCategory">Other expense category</option>
        </select>
        <input className={inputCls} value={optionName} onChange={e=>setOptionName(e.target.value)} placeholder="Enter name" maxLength={80}/>
      </div>
      <button type="button" className={btnPrimary+' w-full'} onClick={saveOption}><Check size={16}/>{editingOption?'Save renamed item':'Add to list'}</button>
      {editingOption&&<button type="button" className={btnGhost+' w-full'} onClick={()=>{setEditingOption(null);setOptionName('');}}>Cancel rename</button>}
      {['contractor','floor','contractorWork','otherCategory'].map(type=>{
        const title={contractor:'Contractors',floor:'Floors',contractorWork:'Contractor work categories',otherCategory:'Other expense categories'}[type];
        return <div key={type} className="space-y-2 border-t border-slate-800 pt-3"><h4 className="text-sm font-semibold">{title}</h4>
          {options.filter(o=>o.type===type&&o.active!==false).map(o=><div key={o.id} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{o.name}</span><button type="button" className="rounded-lg p-2 text-slate-400" onClick={()=>beginRename(o)} aria-label={'Rename '+o.name}><Pencil size={15}/></button><button type="button" className="rounded-lg p-2 text-slate-400" onClick={()=>archiveOption(o)} aria-label={'Archive '+o.name}><Archive size={15}/></button></div>)}
        </div>;
      })}
    </section>}

    {tab==='contractors'&&<section className={cardCls+' space-y-3 p-3'}>
      <h3 className="font-semibold">Contractor payment history</h3>
      <label className="block text-xs text-slate-500">Contractor<select className={inputCls+' mt-1'} value={selectedContractor} onChange={e=>{setSelectedContractor(e.target.value);setSelectedFloor('');setSelectedWork('');}}><option value="">All contractors</option>{contractors.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs text-slate-500">Floor<select className={inputCls+' mt-1'} value={selectedFloor} onChange={e=>setSelectedFloor(e.target.value)}><option value="">All floors</option>{floors.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        <label className="block text-xs text-slate-500">Work category<select className={inputCls+' mt-1'} value={selectedWork} onChange={e=>setSelectedWork(e.target.value)}><option value="">All work</option>{workCats.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
      </div>
      {selectedContractorName&&<p className="text-xs text-emerald-300">{selectedContractorName} · Total paid: {money(rows.filter(r=>r.contractorId===selectedContractor).reduce((s,r)=>s+r.amount,0),currency)}</p>}
    </section>}
    {tab==='other'&&<section className={cardCls+' p-3'}>
      <label className="block text-xs text-slate-500">Expense category<select className={inputCls+' mt-1'} value={selectedOther} onChange={e=>setSelectedOther(e.target.value)}><option value="">All other expenses</option>{otherCats.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
    </section>}
    <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input className={inputCls+' pl-9'} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search person, category, description or amount"/></div>
    <div className="flex items-center justify-between"><h3 className="font-semibold">{tab==='overall'?'All construction payments':tab==='contractors'?'Contractor payments':'Other construction expenses'}</h3><span className="text-xs text-slate-500">{currentRows.length} entries · {money(viewTotal,currency)}</span></div>
    {loading?<p className="py-8 text-center text-sm text-slate-500">Loading construction records…</p>:currentRows.length===0?<div className={cardCls+' p-6 text-center text-sm text-slate-500'}>No payments here yet. Add a payment or create your own categories using Customize.</div>:<div className="space-y-2">
      {currentRows.map(r=><article key={(r.legacy?'legacy-':'entry-')+r.id} className={cardCls+' space-y-2 p-3'}>
        <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><div className="text-sm font-semibold">{r.entryType==='contractor'?(r.contractorName||r.person||'Contractor'):r.categoryName}</div><div className="mt-1 text-xs text-slate-500">{r.entryType==='contractor'?[(r.contractorName||r.person),r.floorName,r.categoryName].filter(Boolean).join(' · '):[r.person,r.description].filter(Boolean).join(' · ')}</div><div className="mt-1 text-xs text-slate-400">{formatDateTime(r.date)} · {METHODS.find(m=>m[0]===r.method)?.[1]||r.method||'Legacy'}{r.legacy?' · Older record':''}</div></div><div className="shrink-0 text-right"><div className="font-bold text-rose-300">{money(r.amount,currency)}</div>{!r.legacy&&<div className="mt-1 flex justify-end gap-1"><button type="button" className="rounded p-1 text-slate-400" onClick={()=>openEdit(r)} aria-label="Edit payment"><Pencil size={14}/></button><button type="button" className="rounded p-1 text-slate-400" onClick={()=>{if(window.confirm('Delete this construction payment?'))onDeleteEntry(r.id);}} aria-label="Delete payment"><Trash2 size={14}/></button></div>}</div></div>
        {r.description&&r.entryType==='contractor'&&<p className="text-xs text-slate-400">{r.description}</p>}{r.note&&<p className="text-xs text-slate-400">{r.note}</p>}
      </article>)}
    </div>}

    {showEntry&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center"><section className={cardCls+' max-h-[90vh] w-full max-w-lg overflow-y-auto p-4'}>
      <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{editingEntry?'Edit payment':'Record construction payment'}</h3><button type="button" onClick={()=>{setShowEntry(false);resetEntry();}}><X size={18}/></button></div>
      <form onSubmit={submitEntry} className="space-y-3">
        {!editingEntry&&<label className="block text-xs text-slate-500">Payment type<select className={inputCls+' mt-1'} value={entryType} onChange={e=>{setEntryType(e.target.value);setCategoryId('');}}><option value="contractor">Contractor payment</option><option value="other">Other construction expense</option></select></label>}
        {entryType==='contractor'?<>
          <label className="block text-xs text-slate-500">Contractor<select required className={inputCls+' mt-1'} value={contractorId} onChange={e=>setContractorId(e.target.value)}><option value="">Select contractor</option>{contractors.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
          <label className="block text-xs text-slate-500">Floor<select required className={inputCls+' mt-1'} value={floorId} onChange={e=>setFloorId(e.target.value)}><option value="">Select floor</option>{floors.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
          <label className="block text-xs text-slate-500">Work category<select required className={inputCls+' mt-1'} value={categoryId} onChange={e=>setCategoryId(e.target.value)}><option value="">Select work</option>{workCats.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        </>:<label className="block text-xs text-slate-500">Expense category<select required className={inputCls+' mt-1'} value={categoryId} onChange={e=>setCategoryId(e.target.value)}><option value="">Select category</option>{otherCats.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
        <label className="block text-xs text-slate-500">Person / supplier (optional)<input className={inputCls+' mt-1'} value={person} onChange={e=>setPerson(e.target.value)} placeholder="e.g. Ijaz" maxLength={120}/></label>
        <label className="block text-xs text-slate-500">Amount<input required className={inputCls+' mt-1'} type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00"/></label>
        <div className="grid grid-cols-2 gap-2"><label className="block text-xs text-slate-500">Payment date<input required className={inputCls+' mt-1'} type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label><label className="block text-xs text-slate-500">Payment method<select className={inputCls+' mt-1'} value={method} onChange={e=>setMethod(e.target.value)}>{METHODS.map(m=><option key={m[0]} value={m[0]}>{m[1]}</option>)}</select></label></div>
        <label className="block text-xs text-slate-500">Description (optional)<input className={inputCls+' mt-1'} value={description} onChange={e=>setDescription(e.target.value)} placeholder="What was this payment for?" maxLength={300}/></label>
        <label className="block text-xs text-slate-500">Notes (optional)<input className={inputCls+' mt-1'} value={note} onChange={e=>setNote(e.target.value)} placeholder="Additional details" maxLength={300}/></label>
        <button className={btnPrimary+' w-full'}>{editingEntry?'Save changes':'Save payment'}</button>
      </form>
    </section></div>}
  </div>;
}

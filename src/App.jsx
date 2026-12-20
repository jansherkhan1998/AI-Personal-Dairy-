import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  BookOpen,
  Bot,
  CheckCircle2,
  CloudOff,
  History as HistoryIcon,
  Home as HomeIcon,
  Info,
  RefreshCw,
  Settings as SettingsIcon,
  Target,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useLocalStorage, useOnline } from './hooks';
import { removeTransaction, restoreTransactions, saveTransaction, useTransactions, ensureWorkspaceAccess, useConstructionRecords, saveConstructionOption, saveConstructionEntry, deleteConstructionEntry, usePlanningRecords, saveBudget, deleteBudget, saveSavingsGoal, contributeSavings, deleteSavingsGoal, saveRecurringExpense, recordRecurringExpense, deleteRecurringExpense } from './data';
import { auth } from './auth';
import { endOfDay, money, startOfDay } from './utils';
import SetupScreen from './components/SetupScreen';
import LockScreen from './components/LockScreen';
import EntryForm from './components/EntryForm';
import HistoryTab from './components/HistoryTab';
import StatsTab from './components/StatsTab';
import SettingsTab from './components/SettingsTab';
import ConstructionTab from './components/ConstructionTab';
import AssistantTab from './components/AssistantTab';
import PlanningTab from './components/PlanningTab';
import { cardCls } from './components/ui';

const TABS = [
  ['home', 'Home', HomeIcon],
  ['construction', 'Construction', Building2],
  ['history', 'History', HistoryIcon],
  ['stats', 'Stats', BarChart3],
  ['planning', 'Plan', Target],
  ['settings', 'Settings', SettingsIcon],
  ['assistant', 'AI', Bot],
];

const TOAST_STYLES = {
  ok: ['bg-emerald-600 text-white', CheckCircle2],
  offline: ['bg-amber-500 text-slate-950', CloudOff],
  info: ['bg-sky-600 text-white', Info],
  error: ['bg-rose-600 text-white', AlertTriangle],
};

export default function App() {
  const [workspace, setWorkspace] = useLocalStorage('pd.workspace', '');
  const [rawCurrency, setCurrency] = useLocalStorage('pd.currency', 'Rs.');
  const [pinHash, setPinHash] = useLocalStorage('pd.pin', null);
  const [locked, setLocked] = useState(!!pinHash);
  const [tab, setTab] = useState('home');
  const [toast, setToast] = useState(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [workspaceAccessError, setWorkspaceAccessError] = useState('');

  const currency = (rawCurrency || '').trim() || 'Rs.';
  const online = useOnline();
  const { txs, loading, pending, error } = useTransactions(workspaceReady ? workspace : '');
  const construction = useConstructionRecords(workspaceReady ? workspace : '');
  const planning = usePlanningRecords(workspaceReady ? workspace : '');

  useEffect(() => {
    let active = true;
    setWorkspaceReady(false);
    setWorkspaceAccessError('');
    if (!workspace || !auth.currentUser) return () => { active = false; };
    ensureWorkspaceAccess(workspace, auth.currentUser)
      .then((allowed) => {
        if (!active) return;
        if (allowed) setWorkspaceReady(true);
        else setWorkspaceAccessError('This workspace is already claimed by another account. Ask its owner to invite you.');
      })
      .catch((err) => {
        if (active) setWorkspaceAccessError(err.message || 'Could not verify workspace access.');
      });
    return () => { active = false; };
  }, [workspace]);

  // ----- Toasts -----
  const toastTimer = useRef(null);
  const showToast = useCallback((message, kind = 'ok') => {
    clearTimeout(toastTimer.current);
    setToast({ message, kind, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Firestore writes resolve only after the server acknowledges them, so we never
  // await them in the UI: we toast immediately and again when the sync completes.
  const trackWrite = useCallback(
    (promise, label) => {
      const wasOffline = !navigator.onLine;
      let settled = false;
      let slow = null;
      if (wasOffline) {
        showToast(`${label} offline - will sync automatically`, 'offline');
      } else {
        slow = setTimeout(() => {
          if (!settled) showToast(`${label} on this device - syncing...`, 'info');
        }, 2000);
      }
      Promise.resolve(promise)
        .then(() => {
          settled = true;
          clearTimeout(slow);
          showToast(wasOffline ? 'Synced to cloud' : `${label} · Synced to cloud`, 'ok');
        })
        .catch((err) => {
          settled = true;
          clearTimeout(slow);
          showToast(`Couldn't sync: ${err.code || err.message}`, 'error');
        });
    },
    [showToast]
  );

  const handleAdd = (data) => trackWrite(saveTransaction(workspace, data).promise, 'Saved');
  const handleUpdate = (id, data) => trackWrite(saveTransaction(workspace, { ...data, id }).promise, 'Updated');
  const handleDelete = (id) => trackWrite(removeTransaction(workspace, id), 'Deleted');
  const handleSaveConstructionOption = (option) => trackWrite(saveConstructionOption(workspace, option), 'Construction option saved');
  const handleSaveConstructionEntry = (entry) => trackWrite(saveConstructionEntry(workspace, entry), 'Construction payment saved');
  const handleDeleteConstructionEntry = (id) => trackWrite(deleteConstructionEntry(workspace, id), 'Construction payment deleted');
  const handleSaveBudget = (item) => trackWrite(saveBudget(workspace, item), 'Budget saved');
  const handleDeleteBudget = (id) => trackWrite(deleteBudget(workspace, id), 'Budget removed');
  const handleSaveGoal = (item) => trackWrite(saveSavingsGoal(workspace, item), 'Savings goal created');
  const handleContribute = (id, amount) => trackWrite(contributeSavings(workspace, id, amount), 'Savings updated');
  const handleDeleteGoal = (id) => trackWrite(deleteSavingsGoal(workspace, id), 'Savings goal deleted');
  const handleSaveRecurring = (item) => trackWrite(saveRecurringExpense(workspace, item), 'Reminder saved');
  const handleRecordRecurring = (id) => trackWrite(recordRecurringExpense(workspace, id), 'Recurring expense recorded');
  const handleDeleteRecurring = (id) => trackWrite(deleteRecurringExpense(workspace, id), 'Reminder deleted');
  const handleRestore = (items) => {
    const { count, promise } = restoreTransactions(workspace, items);
    trackWrite(promise, `Restored ${count} record${count === 1 ? '' : 's'}`);
  };

  // ----- Auto re-lock after 30s in the background -----
  const hiddenAt = useRef(0);
  useEffect(() => {
    if (!pinHash) return undefined;
    const onVisibility = () => {
      if (document.hidden) hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > 30000) setLocked(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pinHash]);

  const today = useMemo(() => {
    const lo = startOfDay(Date.now());
    const hi = endOfDay(Date.now());
    return txs.filter((t) => t.type === 'expense' && t.date >= lo && t.date <= hi).reduce((s, t) => s + t.amount, 0);
  }, [txs]);

  // ----- Gates -----
  if (pinHash && locked) {
    return (
      <LockScreen
        pinHash={pinHash}
        workspace={workspace}
        onUnlock={() => setLocked(false)}
        onForgot={() => {
          setPinHash(null);
          setLocked(false);
        }}
      />
    );
  }
  if (!workspace) return <SetupScreen onDone={setWorkspace} />;
  if (workspaceAccessError) return <div className='mx-auto flex min-h-[100dvh] max-w-lg flex-col justify-center bg-slate-950 px-6 text-center'><h1 className='text-xl font-bold'>Workspace access required</h1><p className='mt-3 text-sm text-rose-300'>{workspaceAccessError}</p><button className='mt-5 rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950' onClick={() => setWorkspace('')}>Choose another workspace</button></div>;
  if (!workspaceReady) return <div className='flex min-h-[100dvh] items-center justify-center bg-slate-950 text-emerald-300'>Securing your workspace…</div>;

  const pill = !online
    ? { text: 'Offline', cls: 'bg-amber-500/20 text-amber-300', Icon: WifiOff, spin: false }
    : pending
    ? { text: 'Syncing', cls: 'bg-sky-500/20 text-sky-300', Icon: RefreshCw, spin: true }
    : { text: 'Online', cls: 'bg-emerald-500/20 text-emerald-300', Icon: Wifi, spin: false };

  const [toastCls, ToastIcon] = toast ? TOAST_STYLES[toast.kind] || TOAST_STYLES.ok : [];

  return (
    <div className="mx-auto flex h-[100dvh] max-w-lg flex-col bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="shrink-0 bg-gradient-to-b from-emerald-900 to-emerald-950 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen size={22} className="text-emerald-300" />
            <h1 className="text-lg font-bold">Personal Diary</h1>
          </div>
          <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${pill.cls}`}>
            <pill.Icon size={14} className={pill.spin ? 'animate-spin' : ''} />
            {pill.text}
          </span>
        </div>
      </header>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(4.25rem+env(safe-area-inset-top))] z-50 flex justify-center px-4">
          <div
            key={toast.id}
            role="status"
            className={`flex max-w-sm animate-toast-in items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg ${toastCls}`}
          >
            <ToastIcon size={18} className="shrink-0" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {error && (
        <div className="mx-4 mt-3 flex gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            {error.code === 'permission-denied'
              ? 'Cloud sync is blocked by your Firestore security rules. Entries are not being saved to the cloud - see README (Firestore rules).'
              : `Cloud error: ${error.code || error.message}. Your device copy is still available.`}
          </span>
        </div>
      )}

      {/* Content */}
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className={tab === 'home' ? 'space-y-4 p-4' : 'hidden'}>
          <div className={`${cardCls} flex items-center justify-between px-4 py-3`}>
            <span className="text-sm text-slate-400">Spent today</span>
            <span className="text-base font-bold text-rose-300">{money(today, currency)}</span>
          </div>
          <div className={`${cardCls} p-4`}>
            <EntryForm currency={currency} submitLabel="Save entry" onSubmit={handleAdd} resetAfter />
          </div>
        </div>

        {tab === 'construction' && <ConstructionTab currency={currency} obligations={construction.obligations} payments={construction.payments} options={construction.options} entries={construction.entries} loading={construction.loading} onSaveOption={handleSaveConstructionOption} onSaveEntry={handleSaveConstructionEntry} onDeleteEntry={handleDeleteConstructionEntry} />}
        {tab === 'history' && (
          <HistoryTab txs={txs} loading={loading} currency={currency} onUpdate={handleUpdate} onDelete={handleDelete} constructionEntries={construction.entries} constructionOptions={construction.options} constructionObligations={construction.obligations} constructionPayments={construction.payments} />
        )}
        {tab === 'stats' && <StatsTab txs={txs} currency={currency} onRestore={handleRestore} showToast={showToast} />}
        {tab === 'planning' && <PlanningTab txs={txs} currency={currency} budgets={planning.budgets} goals={planning.goals} recurring={planning.recurring} onSaveBudget={handleSaveBudget} onDeleteBudget={handleDeleteBudget} onSaveGoal={handleSaveGoal} onContribute={handleContribute} onDeleteGoal={handleDeleteGoal} onSaveRecurring={handleSaveRecurring} onRecordRecurring={handleRecordRecurring} onDeleteRecurring={handleDeleteRecurring} />}
        {tab === 'assistant' && <AssistantTab workspace={workspace} txs={txs} obligations={construction.obligations} payments={construction.payments} currency={currency} />}
        {tab === 'settings' && (
          <SettingsTab
            workspace={workspace}
            onChangeWorkspace={setWorkspace}
            currency={currency}
            rawCurrency={rawCurrency}
            setCurrency={setCurrency}
            pinHash={pinHash}
            setPinHash={setPinHash}
            online={online}
            pending={pending}
            count={txs.length}
            showToast={showToast}
          />
        )}
      </main>

      {/* Bottom navigation */}
      <nav className="shrink-0 border-t border-slate-800 bg-slate-900 pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-7">
          {TABS.map(([id, label, Icon]) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => setTab(id)}
                aria-current={tab === id ? 'page' : undefined}
                className={`flex w-full flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
                  tab === id ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                <Icon size={22} />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

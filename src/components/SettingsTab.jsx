import { useState } from 'react';
import {
  Copy, Eye, EyeOff, KeyRound, Lock, Smartphone, Wifi, WifiOff, LogOut,
  BookOpen, Users, Wallet, History, BarChart3, HardHat, ShieldCheck,
  Cloud, Sparkles, ChevronDown, ChevronUp, Target,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../auth';
import { normalizeKey } from '../utils';
import { btnGhost, cardCls, inputCls } from './ui';
import Modal from './Modal';
import ConfirmDialog from './ConfirmDialog';
import PinDialog from './PinDialog';
import WorkspaceKeyForm from './WorkspaceKeyForm';
import { inviteWorkspaceMember } from '../data';

const CURRENCY_CHIPS = ['Rs.', 'PKR', '$', '€', '£', 'AED'];

const FEATURES = [
  { icon: Wallet, title: 'Income & expenses', description: 'Record money coming in or going out, choose a category and payment method, and add a date, time and note.', location: 'Home' },
  { icon: History, title: 'Searchable transaction history', description: 'Find records, filter by date, category, payment method or type, sort the list, and edit or delete entries.', location: 'History' },
  { icon: BarChart3, title: 'Monthly statistics', description: 'Review monthly income and spending totals and see how expenses or income are divided by category.', location: 'Stats' },
  { icon: Target, title: 'Financial planning', description: 'Set monthly category budgets, track savings goals and manage recurring bill reminders.', location: 'Plan' },
  { icon: HardHat, title: 'Construction expense ledger', description: 'Track contractor, supplier, guard, labour and other construction obligations. Record installments and see paid and outstanding balances.', location: 'Construction' },
  { icon: Cloud, title: 'Transaction export & backup', description: 'Export this month or all transactions to CSV, create a JSON transaction backup, and restore transactions from a JSON backup.', location: 'Stats → Export & backup' },
  { icon: Users, title: 'Shared workspaces', description: 'Keep records in a workspace and invite people by their sign-in email as Editors or read-only Viewers. The owner controls invitations.', location: 'Settings → Workspace & Members' },
  { icon: ShieldCheck, title: 'Account and app protection', description: 'Sign in with Google or email/password, reset an email/password account password, and optionally protect this device with a 4-digit app PIN.', location: 'Sign-in screen / Settings' },
  { icon: Smartphone, title: 'Installable app & offline support', description: 'Install the diary from your browser on a supported device. Records can be used offline and sync when the connection returns.', location: 'Browser install menu / app status' },
];

function SectionHeading({ icon: Icon, children, description }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        {Icon && <Icon size={18} className="text-emerald-400" />}
        <h2 className="font-semibold">{children}</h2>
      </div>
      {description && <p className="text-xs text-slate-500">{description}</p>}
    </div>
  );
}

export default function SettingsTab({
  workspace,
  onChangeWorkspace,
  currency,
  rawCurrency,
  setCurrency,
  pinHash,
  setPinHash,
  online,
  pending,
  count,
  showToast,
}) {
  const [reveal, setReveal] = useState(false);
  const [changingKey, setChangingKey] = useState(false);
  const [confirmKey, setConfirmKey] = useState(null);
  const [pinMode, setPinMode] = useState(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
  const [inviting, setInviting] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);

  const masked = workspace.length > 4 ? `${workspace.slice(0, 2)}${'•'.repeat(Math.max(workspace.length - 4, 4))}${workspace.slice(-2)}` : '••••';

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(workspace);
      showToast('Workspace ID copied');
    } catch {
      showToast('Could not copy - reveal the ID and copy it manually', 'error');
    }
  };

  return (
    <div className="space-y-4 p-4">
      {/* Feature guide */}
      <section className={`${cardCls} space-y-3 p-4`}>
        <button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setGuideOpen((v) => !v)} aria-expanded={guideOpen}>
          <div className="flex items-center gap-2">
            <BookOpen size={19} className="text-emerald-400" />
            <div>
              <h2 className="font-semibold">What can my diary do?</h2>
              <p className="text-xs text-slate-500">A guide to the features available in your app</p>
            </div>
          </div>
          {guideOpen ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
        </button>
        {guideOpen && (
          <div className="space-y-3 pt-1">
            {FEATURES.map(({ icon: Icon, title, description, location }) => (
              <div key={title} className="flex gap-3 border-t border-slate-800 pt-3">
                <div className="mt-0.5 rounded-xl bg-emerald-500/10 p-2 text-emerald-300"><Icon size={17} /></div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{description}</p>
                  <p className="mt-1 text-[11px] text-emerald-400/80">Where: {location}</p>
                </div>
              </div>
            ))}
            <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-sky-300"><Sparkles size={16} /> AI assistant — planned</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">AI features are not available yet. A future assistant could answer questions about your records, summarize spending, explain construction balances and help you understand the app. This guide works now without AI.</p>
            </div>
          </div>
        )}
      </section>

      {/* Workspace & access */}
      <div className="space-y-2">
        <div className="px-1">
          <SectionHeading icon={Users} description="Manage which shared set of records you are viewing and who is allowed to access it.">Workspace & Members</SectionHeading>
        </div>
        <section className={`${cardCls} space-y-3 p-4`}>
          <div className="flex items-center gap-2">
            <KeyRound size={18} className="text-emerald-400" />
            <h3 className="font-semibold">Workspace ID</h3>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">This ID identifies the diary workspace and its records. It is not your login or Google account. Your signed-in account must also be an approved member to access this workspace.</p>
          <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-3">
            <code className="min-w-0 flex-1 truncate text-sm">{reveal ? workspace : masked}</code>
            <button type="button" aria-label={reveal ? 'Hide workspace ID' : 'Show workspace ID'} onClick={() => setReveal((r) => !r)} className="text-slate-400">
              {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button type="button" aria-label="Copy workspace ID" onClick={copyKey} className="text-slate-400">
              <Copy size={18} />
            </button>
          </div>
          <button type="button" className={`${btnGhost} w-full`} onClick={() => setChangingKey(true)}>Switch workspace</button>
        </section>

        <section className={`${cardCls} space-y-3 p-4`}>
          <h3 className="font-semibold">Invite a workspace member</h3>
          <p className="text-xs leading-relaxed text-slate-500">Invite someone using the exact email address they use to sign in. After signing in, they can enter this Workspace ID to join. Only the workspace owner can create invitations.</p>
          <form className="space-y-2" onSubmit={async (e) => {
            e.preventDefault();
            setInviting(true);
            try {
              await inviteWorkspaceMember(workspace, inviteEmail, inviteRole);
              showToast('Invitation created. Share the Workspace ID with the invited person.');
              setInviteEmail('');
            } catch (err) {
              showToast(err.code === 'permission-denied' ? 'Only the workspace owner can invite members.' : (err.message || 'Could not create invitation.'), 'error');
            } finally { setInviting(false); }
          }}>
            <input className={inputCls} type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="member@example.com" aria-label="Member email" />
            <select className={inputCls} value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} aria-label="Member role">
              <option value="editor">Editor — can add, edit and delete records</option>
              <option value="viewer">Viewer — read-only access</option>
            </select>
            <button disabled={inviting} className={btnGhost + ' w-full'}>{inviting ? 'Creating invitation…' : 'Create invitation'}</button>
          </form>
          <p className="text-[11px] text-slate-500">Editor: can add, edit and delete records. Viewer: can view records without changing them.</p>
        </section>
      </div>

      {/* Personal preferences */}
      <div className="space-y-2">
        <div className="px-1"><SectionHeading icon={Wallet} description="These preferences affect how the app looks or is protected on this device.">Personal Preferences</SectionHeading></div>
        <section className={`${cardCls} space-y-3 p-4`}>
          <h3 className="font-semibold">Currency symbol</h3>
          <input className={inputCls} value={rawCurrency} maxLength={6} onChange={(e) => setCurrency(e.target.value)} placeholder="Rs." aria-label="Currency symbol" />
          <div className="flex flex-wrap gap-2">
            {CURRENCY_CHIPS.map((c) => (
              <button key={c} type="button" onClick={() => setCurrency(c)} className={`rounded-full border px-3.5 py-1.5 text-sm ${currency === c ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 text-slate-400'}`}>{c}</button>
            ))}
          </div>
        </section>
        <section className={`${cardCls} space-y-3 p-4`}>
          <div className="flex items-center gap-2"><Lock size={18} className="text-emerald-400" /><h3 className="font-semibold">App lock</h3></div>
          <p className="text-xs leading-relaxed text-slate-500">A 4-digit PIN stored only on this phone. It is a privacy lock against casual access, not encryption. The app re-locks after 30 seconds in the background.</p>
          {pinHash ? (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={btnGhost} onClick={() => setPinMode('change')}>Change PIN</button>
              <button type="button" className={btnGhost} onClick={() => setPinMode('remove')}>Remove PIN</button>
            </div>
          ) : <button type="button" className={`${btnGhost} w-full`} onClick={() => setPinMode('set')}>Set a 4-digit PIN</button>}
        </section>
      </div>

      {/* Account */}
      <div className="space-y-2">
        <div className="px-1"><SectionHeading icon={ShieldCheck} description="Your login identity is separate from the workspace you access.">Account & Security</SectionHeading></div>
        <section className={`${cardCls} space-y-3 p-4`}>
          <h3 className="font-semibold">Signed-in account</h3>
          <p className="break-all text-sm text-slate-400">{auth.currentUser?.email || auth.currentUser?.displayName || 'Signed-in account'}</p>
          <p className="text-xs text-slate-500">This is the Google or email/password account used to sign in. Signing out does not delete your workspace or its records.</p>
          <button type="button" className={`${btnGhost} w-full`} onClick={() => signOut(auth)}><LogOut size={16}/> Sign out</button>
        </section>
      </div>

      {/* Connectivity */}
      <section className={`${cardCls} space-y-2 p-4 text-sm`}>
        <div className="flex items-center gap-2 font-semibold">
          {online ? <Wifi size={18} className="text-emerald-400" /> : <WifiOff size={18} className="text-amber-400" />}
          Sync & device status
        </div>
        <p className="text-slate-400">
          {online ? pending ? 'Online - uploading your latest changes...' : 'Online - everything is synced to the cloud.' : 'Offline - entries are saved on this phone and will upload automatically when you are back online.'}
        </p>
        <p className="text-xs text-slate-500">{count} transaction record{count === 1 ? '' : 's'} in this workspace.</p>
        <div className="flex gap-2 pt-1 text-xs text-slate-500"><Smartphone size={14} className="mt-0.5 shrink-0" /><span>Install on Android: Chrome menu (⋮) → "Add to Home screen" / "Install app".</span></div>
      </section>

      {changingKey && (
        <Modal title="Switch workspace" onClose={() => setChangingKey(false)}>
          <p className="mb-3 text-xs text-slate-500">This changes which workspace records you see. It does not change your signed-in account, and your current workspace records remain stored under the old ID.</p>
          <WorkspaceKeyForm initial={workspace} submitLabel="Use this Workspace ID" onSubmit={(key) => {
            if (key === workspace) { setChangingKey(false); return; }
            setConfirmKey(key);
          }} />
        </Modal>
      )}

      {confirmKey && (
        <ConfirmDialog title="Switch workspace?" message="You will see the records stored under the new Workspace ID. You can switch back any time using your previous ID." confirmLabel="Switch" onCancel={() => setConfirmKey(null)} onConfirm={() => {
          onChangeWorkspace(normalizeKey(confirmKey));
          setConfirmKey(null);
          setChangingKey(false);
          showToast('Workspace switched');
        }} />
      )}

      {pinMode && (
        <PinDialog mode={pinMode} pinHash={pinHash} onClose={() => setPinMode(null)}
          onSet={(hash) => { setPinHash(hash); setPinMode(null); showToast('PIN saved'); }}
          onRemove={() => { setPinHash(null); setPinMode(null); showToast('PIN removed'); }}
        />
      )}
    </div>
  );
}

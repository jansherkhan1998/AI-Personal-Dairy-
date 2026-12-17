import { useState } from 'react';
import { Copy, Eye, EyeOff, KeyRound, Lock, Smartphone, Wifi, WifiOff, LogOut } from 'lucide-react';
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

  const masked = workspace.length > 4 ? `${workspace.slice(0, 2)}${'•'.repeat(Math.max(workspace.length - 4, 4))}${workspace.slice(-2)}` : '••••';

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(workspace);
      showToast('Key copied');
    } catch {
      showToast('Could not copy - reveal the key and copy it manually', 'error');
    }
  };

  return (
    <div className="space-y-4 p-4">
      {/* Workspace */}
      <section className={`${cardCls} space-y-3 p-4`}>
        <div className="flex items-center gap-2">
          <KeyRound size={18} className="text-emerald-400" />
          <h2 className="font-semibold">Workspace ID</h2>
        </div>
        <p className="text-xs text-slate-500">
          This ID locates your workspace. Your signed-in account must also be an approved workspace member to access its records.
        </p>
        <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-3">
          <code className="min-w-0 flex-1 truncate text-sm">{reveal ? workspace : masked}</code>
          <button type="button" aria-label={reveal ? 'Hide key' : 'Show key'} onClick={() => setReveal((r) => !r)} className="text-slate-400">
            {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
          <button type="button" aria-label="Copy key" onClick={copyKey} className="text-slate-400">
            <Copy size={18} />
          </button>
        </div>
        <button type="button" className={`${btnGhost} w-full`} onClick={() => setChangingKey(true)}>
          Switch workspace
        </button>
      </section>

      {/* Workspace members */}
      <section className={`${cardCls} space-y-3 p-4`}>
        <h2 className="font-semibold">Invite a workspace member</h2>
        <p className="text-xs text-slate-500">Invite someone by their Firebase sign-in email. After they sign in with that exact email, they can enter this Workspace ID to join. Only the workspace owner can issue invitations.</p>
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
          <input className={inputCls} type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="member@example.com"/>
          <select className={inputCls} value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
            <option value="editor">Editor — can add, edit and delete records</option>
            <option value="viewer">Viewer — read-only access</option>
          </select>
          <button disabled={inviting} className={btnGhost + ' w-full'}>{inviting ? 'Creating invitation…' : 'Create invitation'}</button>
        </form>
      </section>

      {/* Currency */}
      <section className={`${cardCls} space-y-3 p-4`}>
        <h2 className="font-semibold">Currency symbol</h2>
        <input
          className={inputCls}
          value={rawCurrency}
          maxLength={6}
          onChange={(e) => setCurrency(e.target.value)}
          placeholder="Rs."
          aria-label="Currency symbol"
        />
        <div className="flex flex-wrap gap-2">
          {CURRENCY_CHIPS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCurrency(c)}
              className={`rounded-full border px-3.5 py-1.5 text-sm ${
                currency === c ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 text-slate-400'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {/* PIN */}
      <section className={`${cardCls} space-y-3 p-4`}>
        <div className="flex items-center gap-2">
          <Lock size={18} className="text-emerald-400" />
          <h2 className="font-semibold">App lock</h2>
        </div>
        <p className="text-xs text-slate-500">
          A 4-digit PIN stored only on this phone. It hides your records from casual snoopers (it is a privacy lock, not
          encryption). The app re-locks after 30 seconds in the background.
        </p>
        {pinHash ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={btnGhost} onClick={() => setPinMode('change')}>
              Change PIN
            </button>
            <button type="button" className={btnGhost} onClick={() => setPinMode('remove')}>
              Remove PIN
            </button>
          </div>
        ) : (
          <button type="button" className={`${btnGhost} w-full`} onClick={() => setPinMode('set')}>
            Set a 4-digit PIN
          </button>
        )}
      </section>

      {/* Account */}
      <section className={`${cardCls} space-y-3 p-4`}>
        <h2 className="font-semibold">Signed-in account</h2>
        <p className="break-all text-sm text-slate-400">{auth.currentUser?.email || auth.currentUser?.displayName || 'Google account'}</p>
        <button type="button" className={`${btnGhost} w-full`} onClick={() => signOut(auth)}><LogOut size={16}/> Sign out</button>
      </section>

      {/* Status */}
      <section className={`${cardCls} space-y-2 p-4 text-sm`}>
        <div className="flex items-center gap-2 font-semibold">
          {online ? <Wifi size={18} className="text-emerald-400" /> : <WifiOff size={18} className="text-amber-400" />}
          Sync status
        </div>
        <p className="text-slate-400">
          {online
            ? pending
              ? 'Online - uploading your latest changes...'
              : 'Online - everything is synced to the cloud.'
            : 'Offline - entries are saved on this phone and will upload automatically when you are back online.'}
        </p>
        <p className="text-xs text-slate-500">{count} record{count === 1 ? '' : 's'} in this workspace.</p>
        <div className="flex gap-2 pt-1 text-xs text-slate-500">
          <Smartphone size={14} className="mt-0.5 shrink-0" />
          <span>Install on Android: Chrome menu (⋮) → "Add to Home screen" / "Install app".</span>
        </div>
      </section>

      {changingKey && (
        <Modal title="Change workspace key" onClose={() => setChangingKey(false)}>
          <p className="mb-3 text-xs text-slate-500">
            Switching keys shows a different set of records. Your current records stay safe under your old key.
          </p>
          <WorkspaceKeyForm
            initial={workspace}
            submitLabel="Use this key"
            onSubmit={(key) => {
              if (key === workspace) {
                setChangingKey(false);
                return;
              }
              setConfirmKey(key);
            }}
          />
        </Modal>
      )}

      {confirmKey && (
        <ConfirmDialog
          title="Switch workspace?"
          message="You will see the records stored under the new key. You can switch back any time with your old key."
          confirmLabel="Switch"
          onCancel={() => setConfirmKey(null)}
          onConfirm={() => {
            onChangeWorkspace(normalizeKey(confirmKey));
            setConfirmKey(null);
            setChangingKey(false);
            showToast('Workspace switched');
          }}
        />
      )}

      {pinMode && (
        <PinDialog
          mode={pinMode}
          pinHash={pinHash}
          onClose={() => setPinMode(null)}
          onSet={(hash) => {
            setPinHash(hash);
            setPinMode(null);
            showToast('PIN saved');
          }}
          onRemove={() => {
            setPinHash(null);
            setPinMode(null);
            showToast('PIN removed');
          }}
        />
      )}
    </div>
  );
}

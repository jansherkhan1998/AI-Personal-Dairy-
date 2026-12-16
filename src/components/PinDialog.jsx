import { useState } from 'react';
import { hashPin } from '../utils';
import { btnGhost, btnPrimary, btnDanger, inputCls } from './ui';
import Modal from './Modal';

const digits = (v) => v.replace(/\D/g, '').slice(0, 4);

function PinField({ label, value, onChange }) {
  return (
    <label className="block text-xs text-slate-500">
      {label}
      <input
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={4}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(digits(e.target.value))}
        className={`${inputCls} mt-1 text-center text-2xl tracking-[0.6em]`}
        placeholder="••••"
      />
    </label>
  );
}

// mode: 'set' | 'change' | 'remove'
export default function PinDialog({ mode, pinHash, onClose, onSet, onRemove }) {
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');
  const [cf, setCf] = useState('');
  const [err, setErr] = useState('');

  const needCurrent = mode === 'change' || mode === 'remove';
  const needNew = mode === 'set' || mode === 'change';
  const title = mode === 'set' ? 'Set PIN lock' : mode === 'change' ? 'Change PIN' : 'Remove PIN lock';

  const submit = (e) => {
    e.preventDefault();
    if (needCurrent && hashPin(cur) !== pinHash) {
      setErr('Current PIN is incorrect.');
      return;
    }
    if (needNew) {
      if (nw.length !== 4) {
        setErr('PIN must be exactly 4 digits.');
        return;
      }
      if (nw !== cf) {
        setErr('The two PINs do not match.');
        return;
      }
      onSet(hashPin(nw));
    } else {
      onRemove();
    }
  };

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {needCurrent && <PinField label="Current PIN" value={cur} onChange={(v) => { setCur(v); setErr(''); }} />}
        {needNew && (
          <>
            <PinField label="New 4-digit PIN" value={nw} onChange={(v) => { setNw(v); setErr(''); }} />
            <PinField label="Confirm new PIN" value={cf} onChange={(v) => { setCf(v); setErr(''); }} />
          </>
        )}
        {err && <p className="text-sm text-rose-400">{err}</p>}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={mode === 'remove' ? btnDanger : btnPrimary}>
            {mode === 'remove' ? 'Remove' : 'Save PIN'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

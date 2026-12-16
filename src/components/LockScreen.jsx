import { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { hashPin, normalizeKey } from '../utils';
import { btnGhost, btnPrimary, inputCls } from './ui';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];

export default function LockScreen({ pinHash, workspace, onUnlock, onForgot }) {
  const [pin, setPin] = useState('');
  const [bad, setBad] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [key, setKey] = useState('');
  const [keyErr, setKeyErr] = useState('');

  useEffect(() => {
    if (pin.length !== 4) return undefined;
    if (hashPin(pin) === pinHash) {
      onUnlock();
      return undefined;
    }
    setBad(true);
    const t = setTimeout(() => {
      setBad(false);
      setPin('');
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  const press = (k) => {
    if (bad) return;
    if (k === 'back') setPin((p) => p.slice(0, -1));
    else if (k) setPin((p) => (p.length < 4 ? p + k : p));
  };

  const resetWithKey = (e) => {
    e.preventDefault();
    if (normalizeKey(key) === workspace) onForgot();
    else setKeyErr("That doesn't match your workspace key.");
  };

  if (forgot) {
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-sm flex-col justify-center bg-slate-950 px-6">
        <h1 className="text-xl font-bold">Reset PIN</h1>
        <p className="mt-2 text-sm text-slate-400">
          Enter your Secret Workspace Key to remove the PIN lock. You can set a new PIN afterwards in Settings.
        </p>
        <form onSubmit={resetWithKey} className="mt-4 space-y-3">
          <input
            className={inputCls}
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setKeyErr('');
            }}
            placeholder="Workspace key"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          {keyErr && <p className="text-sm text-rose-400">{keyErr}</p>}
          <button type="submit" className={`${btnPrimary} w-full`}>
            Remove PIN & unlock
          </button>
          <button type="button" className={`${btnGhost} w-full`} onClick={() => setForgot(false)}>
            Back
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-sm flex-col items-center justify-center bg-slate-950 px-6">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
        <Lock size={26} />
      </div>
      <h1 className="text-xl font-bold">Personal Diary</h1>
      <p className="mt-1 text-sm text-slate-400">Enter your 4-digit PIN</p>

      <div className={`my-6 flex gap-4 ${bad ? 'animate-shake' : ''}`}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 ${
              i < pin.length ? (bad ? 'border-rose-500 bg-rose-500' : 'border-emerald-400 bg-emerald-400') : 'border-slate-600'
            }`}
          />
        ))}
      </div>

      <div className="grid w-full max-w-[260px] grid-cols-3 gap-3">
        {KEYS.map((k, i) =>
          k === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => press(k)}
              aria-label={k === 'back' ? 'Delete' : k}
              className="flex h-16 items-center justify-center rounded-2xl bg-slate-800 text-2xl font-semibold text-slate-100 transition active:scale-95 active:bg-slate-700"
            >
              {k === 'back' ? <Delete size={24} /> : k}
            </button>
          )
        )}
      </div>

      <button type="button" className="mt-6 text-sm text-slate-500 underline" onClick={() => setForgot(true)}>
        Forgot PIN?
      </button>
    </div>
  );
}

import { useState } from 'react';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { BookOpen, Mail, LockKeyhole, Chrome } from 'lucide-react';
import { auth, googleProvider } from '../auth';
import { btnPrimary, btnGhost, inputCls } from './ui';

export default function AuthScreen() {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const run = async (action) => {
    setBusy(true); setError(''); setMessage('');
    try { await action(); }
    catch (e) {
      const messages = {
        'auth/email-already-in-use': 'An account already exists for this email. Sign in instead.',
        'auth/invalid-credential': 'Email or password is incorrect.',
        'auth/weak-password': 'Use a password with at least 6 characters.',
        'auth/invalid-email': 'Enter a valid email address.',
        'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
        'auth/unauthorized-domain': 'This website domain is not authorized in Firebase Authentication settings.',
        'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Console.',
      };
      setError(messages[e.code] || e.message || 'Authentication failed.');
    } finally { setBusy(false); }
  };

  const submit = (e) => {
    e.preventDefault();
    if (mode === 'reset') return run(async () => {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage('Password reset email sent. Check your inbox.');
    });
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    return run(() => mode === 'signup'
      ? createUserWithEmailAndPassword(auth, email.trim(), password)
      : signInWithEmailAndPassword(auth, email.trim(), password));
  };

  return <div className="mx-auto flex min-h-[100dvh] max-w-lg flex-col justify-center bg-slate-950 px-5 py-10">
    <div className="mb-7 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400"><BookOpen size={32}/></div>
      <h1 className="text-2xl font-bold text-slate-100">Personal Diary</h1>
      <p className="mt-2 text-sm text-slate-400">Securely sign in to access your personal finance workspace.</p>
    </div>
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="mb-4 text-lg font-semibold">{mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset password' : 'Welcome back'}</h2>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-xs font-semibold text-slate-400">EMAIL ADDRESS</label>
        <div className="relative"><Mail className="absolute left-3 top-3.5 text-slate-500" size={17}/><input className={inputCls+' pl-10'} type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>
        {mode !== 'reset' && <><label className="block pt-1 text-xs font-semibold text-slate-400">PASSWORD</label><div className="relative"><LockKeyhole className="absolute left-3 top-3.5 text-slate-500" size={17}/><input className={inputCls+' pl-10'} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></div></>}
        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
        {message && <p role="status" className="text-sm text-emerald-400">{message}</p>}
        <button disabled={busy} className={btnPrimary+' w-full disabled:opacity-50'}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset email' : 'Sign in'}</button>
      </form>
      {mode !== 'reset' && <div className="my-4 flex items-center gap-3 text-xs text-slate-600"><span className="h-px flex-1 bg-slate-800"/><span>OR</span><span className="h-px flex-1 bg-slate-800"/></div>}
      {mode !== 'reset' && <button disabled={busy} onClick={()=>run(()=>signInWithPopup(auth, googleProvider))} className={btnGhost+' w-full disabled:opacity-50'}><Chrome size={17}/> Continue with Google</button>}
      <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm">
        {mode === 'signin' && <><button className="text-emerald-400" onClick={()=>{setMode('signup');setError('');setMessage('')}}>Create account</button><button className="text-slate-400" onClick={()=>{setMode('reset');setError('');setMessage('')}}>Forgot password?</button></>}
        {mode !== 'signin' && <button className="text-emerald-400" onClick={()=>{setMode('signin');setError('');setMessage('')}}>Back to sign in</button>}
      </div>
    </div>
    <p className="mt-4 text-center text-xs text-slate-600">Your account is protected by Firebase Authentication.</p>
  </div>;
}

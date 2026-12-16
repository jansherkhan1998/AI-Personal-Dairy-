import { BookOpen, ShieldCheck } from 'lucide-react';
import WorkspaceKeyForm from './WorkspaceKeyForm';

export default function SetupScreen({ onDone }) {
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-lg flex-col justify-center bg-slate-950 px-5 py-10 pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
          <BookOpen size={32} />
        </div>
        <h1 className="text-2xl font-bold">Welcome to Personal Diary</h1>
        <p className="mt-2 text-sm text-slate-400">
          Choose a <span className="font-semibold text-slate-200">Secret Workspace Key</span>. It keeps your records
          separate from everyone else's - no email or password needed.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <WorkspaceKeyForm submitLabel="Start tracking" onSubmit={onDone} />
      </div>

      <div className="mt-5 flex gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-400">
        <ShieldCheck className="mt-0.5 shrink-0 text-emerald-400" size={18} />
        <p>
          Enter the <b className="text-slate-200">same key</b> on another phone or browser to see the same records
          instantly. Anyone who knows your key can read your data, so make it long and keep it private. Tip: tap
          Generate for a strong random key and save it somewhere safe.
        </p>
      </div>
    </div>
  );
}

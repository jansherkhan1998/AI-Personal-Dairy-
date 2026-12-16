import { useState } from 'react';
import { Sparkles, Copy } from 'lucide-react';
import { generateKey, normalizeKey, validateKey } from '../utils';
import { btnGhost, btnPrimary, inputCls } from './ui';

export default function WorkspaceKeyForm({ initial = '', submitLabel = 'Save key', onSubmit }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const key = normalizeKey(value);
    const err = validateKey(key);
    if (err) {
      setError(err);
      return;
    }
    onSubmit(key);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(normalizeKey(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError('Could not copy automatically - select the key and copy it manually.');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <input
        className={inputCls}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError('');
        }}
        placeholder="e.g. my-private-key-2026"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-label="Secret workspace key"
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={btnGhost}
          onClick={() => {
            setValue(generateKey());
            setError('');
          }}
        >
          <Sparkles size={16} /> Generate
        </button>
        <button type="button" className={btnGhost} onClick={copy} disabled={!value}>
          <Copy size={16} /> {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <button type="submit" className={`${btnPrimary} w-full`}>
        {submitLabel}
      </button>
    </form>
  );
}

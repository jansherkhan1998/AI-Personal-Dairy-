import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  runTransaction,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { auth } from './auth';
import { CATEGORIES, INCOME_CATEGORIES, METHODS } from './constants';

const txCol = (ws) => collection(db, 'workspaces', ws, 'transactions');

// ---------- Live subscription (works offline from the local cache) ----------
export function useTransactions(workspace) {
  const [state, setState] = useState({ txs: [], loading: !!workspace, pending: false, error: null });

  useEffect(() => {
    if (!workspace) {
      setState({ txs: [], loading: false, pending: false, error: null });
      return undefined;
    }
    setState((s) => ({ ...s, loading: true, error: null }));
    const unsub = onSnapshot(
      query(txCol(workspace)),
      { includeMetadataChanges: true },
      (snap) => {
        const txs = snap.docs.map((d) => {
          const data = d.data();
          return { ...data, id: d.id, amount: Number(data.amount) || 0, date: Number(data.date) || 0 };
        });
        setState({ txs, loading: false, pending: snap.metadata.hasPendingWrites, error: null });
      },
      (error) => setState((s) => ({ ...s, loading: false, error }))
    );
    return unsub;
  }, [workspace]);

  return state;
}

// ---------- Writes ----------
// These resolve only when the server acknowledges the write, so when offline the
// promise stays pending until the connection returns. The UI never awaits them.
export function saveTransaction(workspace, tx) {
  const { id, ...data } = tx;
  const ref = id ? doc(db, 'workspaces', workspace, 'transactions', id) : doc(txCol(workspace));
  const payload = { ...data, updatedAt: Date.now() };
  if (!id) payload.createdAt = Date.now();
  return { id: ref.id, promise: setDoc(ref, payload, { merge: true }) };
}

export function removeTransaction(workspace, id) {
  return deleteDoc(doc(db, 'workspaces', workspace, 'transactions', id));
}

const validId = (id) => id.length > 0 && id.length <= 100 && !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id);

export function restoreTransactions(workspace, items) {
  const refs = items.map((it) =>
    it.id ? doc(db, 'workspaces', workspace, 'transactions', it.id) : doc(txCol(workspace))
  );
  const promises = [];
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db);
    items.slice(i, i + 400).forEach((it, j) => {
      const { id, ...data } = it;
      batch.set(refs[i + j], data, { merge: true });
    });
    promises.push(batch.commit());
  }
  return { count: items.length, promise: Promise.all(promises) };
}

// ---------- Backup parsing ----------
export function buildBackup(txs, currency) {
  return {
    app: 'personal-diary',
    version: 1,
    exportedAt: new Date().toISOString(),
    currency,
    transactions: txs.map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      category: t.category,
      method: t.method,
      note: t.note || '',
      date: t.date,
      createdAt: t.createdAt || t.date,
      updatedAt: t.updatedAt || t.date,
    })),
  };
}

export function parseBackup(text) {
  if (typeof text !== 'string' || text.length > 5_000_000) {
    throw new Error('Backup file is too large. Choose a JSON file smaller than 5 MB.');
  }
  const json = JSON.parse(text);
  const list = Array.isArray(json) ? json : json && json.transactions;
  if (!Array.isArray(list)) throw new Error('This file does not look like a Personal Diary backup.');
  if (list.length > 10000) throw new Error('This backup contains more than 10,000 transactions. Split it into smaller backups.');

  const items = [];
  const seenIds = new Set();
  let skipped = 0;
  for (const r of list) {
    if (!r || typeof r !== 'object' || !['expense', 'income'].includes(r.type)) {
      skipped++;
      continue;
    }
    const amount = Number(r.amount);
    const date = typeof r.date === 'number' ? r.date : new Date(r.date).getTime();
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000000 || !Number.isFinite(date) || date <= 0) {
      skipped++;
      continue;
    }
    const validRecordId = typeof r.id === 'string' && validId(r.id);
    if (validRecordId && seenIds.has(r.id)) {
      skipped++;
      continue;
    }
    if (validRecordId) seenIds.add(r.id);
    const item = {
      type: r.type,
      amount: Math.round(amount * 100) / 100,
      category: [...CATEGORIES, ...INCOME_CATEGORIES].some((c) => c.id === r.category) ? r.category : (r.type === 'income' ? 'salary' : 'other'),
      method: METHODS.some((m) => m.id === r.method) ? r.method : 'cash',
      note: String(r.note ?? '').slice(0, 500),
      date,
      createdAt: Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
      updatedAt: Date.now(),
    };
    if (validRecordId) item.id = r.id;
    items.push(item);
  }
  return { items, skipped };
}

// Claim a legacy workspace for the first authenticated account that knows its key.
// Once claimed, access is controlled by explicit membership documents.
export async function ensureWorkspaceAccess(workspace, user) {
  if (!workspace || !user?.uid) return false;
  const workspaceRef = doc(db, 'workspaces', workspace);
  const memberRef = doc(db, 'workspaces', workspace, 'members', user.uid);
  return runTransaction(db, async (transaction) => {
    const workspaceSnap = await transaction.get(workspaceRef);
    const memberSnap = await transaction.get(memberRef);
    if (!workspaceSnap.exists()) {
      transaction.set(workspaceRef, {
        ownerId: user.uid,
        name: 'Personal workspace',
        createdAt: Date.now(),
        createdBy: user.uid,
      });
      transaction.set(memberRef, {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
        role: 'owner',
        joinedAt: Date.now(),
      });
      return true;
    }
    if (memberSnap.exists()) return true;
    const inviteId = encodeInviteEmail(user.email || '');
    if (!inviteId) return false;
    const inviteRef = doc(db, 'workspaces', workspace, 'invitations', inviteId);
    const inviteSnap = await transaction.get(inviteRef);
    if (!inviteSnap.exists() || String(inviteSnap.data().email).toLowerCase() !== String(user.email || '').toLowerCase()) return false;
    transaction.set(memberRef, {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      role: inviteSnap.data().role,
      joinedAt: Date.now(),
    });
    transaction.delete(inviteRef);
    return true;
  });
}

export function encodeInviteEmail(email) {
  if (!email || !email.includes('@')) return '';
  return email.trim().toLowerCase();
}

export async function inviteWorkspaceMember(workspace, email, role) {
  const normalized = email.trim().toLowerCase();
  const inviteId = encodeInviteEmail(normalized);
  if (!inviteId) throw new Error('Enter a valid email address.');
  if (!['editor', 'viewer'].includes(role)) throw new Error('Choose Editor or Viewer.');
  return setDoc(doc(db, 'workspaces', workspace, 'invitations', inviteId), {
    email: normalized, role, invitedAt: Date.now(), invitedBy: auth.currentUser?.uid || '',
  });
}


const constructionCol = (workspace) => collection(db, 'workspaces', workspace, 'constructionObligations');
const constructionPaymentsCol = (workspace) => collection(db, 'workspaces', workspace, 'constructionPayments');
const constructionOptionsCol = (workspace) => collection(db, 'workspaces', workspace, 'constructionOptions');
const constructionEntriesCol = (workspace) => collection(db, 'workspaces', workspace, 'constructionEntries');

export function useConstructionRecords(workspace) {
  const [state, setState] = useState({ obligations: [], payments: [], options: [], entries: [], loading: !!workspace, error: null });
  useEffect(() => {
    if (!workspace) {
      setState({ obligations: [], payments: [], options: [], entries: [], loading: false, error: null });
      return undefined;
    }
    let obligations = [], payments = [], options = [], entries = [];
    let ready = 0, failed = false;
    const publish = () => setState({ obligations, payments, options, entries, loading: ready < 4, error: null });
    const fail = (error) => { if (!failed) { failed = true; setState((state) => ({ ...state, loading: false, error })); } };
    const unsubs = [
      onSnapshot(constructionCol(workspace), (snap) => { obligations = snap.docs.map((d) => ({ ...d.data(), id: d.id, totalAmount: Number(d.data().totalAmount) || 0 })); ready++; publish(); }, fail),
      onSnapshot(constructionPaymentsCol(workspace), (snap) => { payments = snap.docs.map((d) => ({ ...d.data(), id: d.id, amount: Number(d.data().amount) || 0 })); ready++; publish(); }, fail),
      onSnapshot(constructionOptionsCol(workspace), (snap) => { options = snap.docs.map((d) => ({ ...d.data(), id: d.id })); ready++; publish(); }, fail),
      onSnapshot(constructionEntriesCol(workspace), (snap) => { entries = snap.docs.map((d) => ({ ...d.data(), id: d.id, amount: Number(d.data().amount) || 0, date: Number(d.data().date) || 0 })); ready++; publish(); }, fail),
    ];
    return () => unsubs.forEach((unsub) => unsub());
  }, [workspace]);
  return state;
}

export function saveConstructionOption(workspace, option) {
  const { id, ...data } = option;
  const ref = id ? doc(constructionOptionsCol(workspace), id) : doc(constructionOptionsCol(workspace));
  return setDoc(ref, { ...data, updatedAt: Date.now(), ...(id ? {} : { createdAt: Date.now() }) }, { merge: true });
}

export function saveConstructionEntry(workspace, entry) {
  const { id, ...data } = entry;
  const ref = id ? doc(constructionEntriesCol(workspace), id) : doc(constructionEntriesCol(workspace));
  return setDoc(ref, { ...data, updatedAt: Date.now(), ...(id ? {} : { createdAt: Date.now() }) }, { merge: true });
}

export function deleteConstructionEntry(workspace, id) {
  return deleteDoc(doc(constructionEntriesCol(workspace), id));
}


// ---------- Financial planning (workspace-scoped) ----------
const budgetsCol = (workspace) => collection(db, 'workspaces', workspace, 'budgets');
const goalsCol = (workspace) => collection(db, 'workspaces', workspace, 'savingsGoals');
const recurringCol = (workspace) => collection(db, 'workspaces', workspace, 'recurringExpenses');

export function usePlanningRecords(workspace) {
  const [state, setState] = useState({ budgets: [], goals: [], recurring: [], loading: !!workspace, error: null });
  useEffect(() => {
    if (!workspace) {
      setState({ budgets: [], goals: [], recurring: [], loading: false, error: null });
      return undefined;
    }
    let budgets = [], goals = [], recurring = [];
    let ready = 0, failed = false;
    const publish = () => setState({ budgets, goals, recurring, loading: ready < 3, error: null });
    const fail = (error) => { if (!failed) { failed = true; setState((s) => ({ ...s, loading: false, error })); } };
    const unsubs = [
      onSnapshot(budgetsCol(workspace), (s) => { budgets = s.docs.map(d => ({ ...d.data(), id: d.id, amount: Number(d.data().amount) || 0 })); ready++; publish(); }, fail),
      onSnapshot(goalsCol(workspace), (s) => { goals = s.docs.map(d => ({ ...d.data(), id: d.id, target: Number(d.data().target) || 0, saved: Number(d.data().saved) || 0 })); ready++; publish(); }, fail),
      onSnapshot(recurringCol(workspace), (s) => { recurring = s.docs.map(d => ({ ...d.data(), id: d.id, amount: Number(d.data().amount) || 0 })).filter(r => r.active !== false); ready++; publish(); }, fail),
    ];
    return () => unsubs.forEach(fn => fn());
  }, [workspace]);
  return state;
}

export function saveBudget(workspace, item) {
  const id = `${item.month}_${item.category}`;
  return setDoc(doc(budgetsCol(workspace), id), { ...item, updatedAt: Date.now() }, { merge: true });
}
export function deleteBudget(workspace, id) {
  return deleteDoc(doc(db, 'workspaces', workspace, 'budgets', id));
}
export function saveSavingsGoal(workspace, item) {
  const ref = doc(goalsCol(workspace));
  return setDoc(ref, { ...item, createdAt: Date.now(), updatedAt: Date.now() });
}
export function contributeSavings(workspace, id, amount) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0 || value > 1000000000000) return Promise.reject(new Error('Enter a valid contribution amount.'));
  const ref = doc(db, 'workspaces', workspace, 'savingsGoals', id);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Savings goal no longer exists.');
    tx.update(ref, { saved: Math.round((Number(snap.data().saved || 0) + value) * 100) / 100, updatedAt: Date.now() });
  });
}
export function deleteSavingsGoal(workspace, id) {
  return deleteDoc(doc(db, 'workspaces', workspace, 'savingsGoals', id));
}
export function saveRecurringExpense(workspace, item) {
  const ref = doc(recurringCol(workspace));
  return setDoc(ref, { ...item, createdAt: Date.now(), updatedAt: Date.now() });
}
export function deleteRecurringExpense(workspace, id) {
  return deleteDoc(doc(db, 'workspaces', workspace, 'recurringExpenses', id));
}
export function recordRecurringExpense(workspace, id) {
  const reminderRef = doc(db, 'workspaces', workspace, 'recurringExpenses', id);
  const transactionRef = doc(txCol(workspace));
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(reminderRef);
    if (!snap.exists() || snap.data().active === false) throw new Error('This recurring reminder is no longer active.');
    const item = snap.data();
    const due = new Date(item.nextDueAt);
    if (item.interval === 'weekly') {
      due.setDate(due.getDate() + 7);
    } else {
      const originalDay = due.getDate();
      const originalMonth = due.getMonth();
      due.setDate(1);
      if (item.interval === 'yearly') due.setFullYear(due.getFullYear() + 1);
      else due.setMonth(due.getMonth() + 1);
      const lastDay = new Date(due.getFullYear(), due.getMonth() + 1, 0).getDate();
      due.setDate(Math.min(originalDay, lastDay));
      if (item.interval === 'yearly' && originalMonth !== due.getMonth()) due.setMonth(originalMonth);
    }
    tx.set(transactionRef, { type: 'expense', amount: item.amount, category: item.category, method: item.method || 'cash', date: Date.now(), note: `Recurring payment: ${item.title}`, createdAt: Date.now(), updatedAt: Date.now() });
    tx.update(reminderRef, { nextDueAt: due.getTime(), updatedAt: Date.now() });
  });
}

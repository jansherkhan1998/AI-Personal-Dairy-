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
  const json = JSON.parse(text);
  const list = Array.isArray(json) ? json : json && json.transactions;
  if (!Array.isArray(list)) throw new Error('This file does not look like a Personal Diary backup.');

  const items = [];
  let skipped = 0;
  for (const r of list) {
    if (!r || typeof r !== 'object') {
      skipped++;
      continue;
    }
    const amount = Number(r.amount);
    const date = typeof r.date === 'number' ? r.date : new Date(r.date).getTime();
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(date)) {
      skipped++;
      continue;
    }
    const item = {
      type: r.type === 'income' ? 'income' : 'expense',
      amount: Math.round(amount * 100) / 100,
      category: [...CATEGORIES, ...INCOME_CATEGORIES].some((c) => c.id === r.category) ? r.category : (r.type === 'income' ? 'salary' : 'other'),
      method: METHODS.some((m) => m.id === r.method) ? r.method : 'cash',
      note: String(r.note ?? '').slice(0, 500),
      date,
      createdAt: Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
      updatedAt: Date.now(),
    };
    if (typeof r.id === 'string' && validId(r.id)) item.id = r.id;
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
  return btoa(email.trim().toLowerCase()).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/g, '');
}

export async function inviteWorkspaceMember(workspace, email, role) {
  const normalized = email.trim().toLowerCase();
  const inviteId = encodeInviteEmail(normalized);
  if (!inviteId) throw new Error('Enter a valid email address.');
  if (!['editor', 'viewer'].includes(role)) throw new Error('Choose Editor or Viewer.');
  return setDoc(doc(db, 'workspaces', workspace, 'invitations', inviteId), {
    email: normalized, role, invitedAt: Date.now(), invitedBy: authUserId(),
  });
}

function authUserId() {
  return db.app?.options?.projectId ? 'workspace-owner' : 'workspace-owner';
}


const constructionCol = (workspace) => collection(db, 'workspaces', workspace, 'constructionObligations');
const constructionPaymentsCol = (workspace) => collection(db, 'workspaces', workspace, 'constructionPayments');

export function useConstructionRecords(workspace) {
  const [state, setState] = useState({ obligations: [], payments: [], loading: !!workspace, error: null });
  useEffect(() => {
    if (!workspace) {
      setState({ obligations: [], payments: [], loading: false, error: null });
      return undefined;
    }
    let obligations = [];
    let payments = [];
    let obligationsReady = false;
    let paymentsReady = false;
    let failed = false;
    const publish = () => setState({ obligations, payments, loading: !(obligationsReady && paymentsReady), error: null });
    const fail = (error) => { if (!failed) { failed = true; setState((s) => ({ ...s, loading: false, error })); } };
    const unsubObligations = onSnapshot(constructionCol(workspace), (snap) => {
      obligations = snap.docs.map((d) => ({ ...d.data(), id: d.id, totalAmount: Number(d.data().totalAmount) || 0 }));
      obligationsReady = true; publish();
    }, fail);
    const unsubPayments = onSnapshot(constructionPaymentsCol(workspace), (snap) => {
      payments = snap.docs.map((d) => ({ ...d.data(), id: d.id, amount: Number(d.data().amount) || 0 }));
      paymentsReady = true; publish();
    }, fail);
    return () => { unsubObligations(); unsubPayments(); };
  }, [workspace]);
  return state;
}

export function saveConstructionObligation(workspace, item) {
  const ref = doc(constructionCol(workspace));
  return setDoc(ref, { ...item, createdAt: Date.now(), updatedAt: Date.now() }).then(() => ref.id);
}

export function recordConstructionPayment(workspace, payment) {
  const ref = doc(constructionPaymentsCol(workspace));
  return setDoc(ref, { ...payment, createdAt: Date.now() });
}

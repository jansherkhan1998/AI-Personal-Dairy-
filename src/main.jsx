import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { onAuthStateChanged } from 'firebase/auth';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import { auth } from './auth';
import './index.css';

registerSW({ immediate: true });

function Root() {
  const [user, setUser] = useState(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  if (user === undefined) return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-emerald-300">Loading your secure session…</div>;
  return user ? <App /> : <AuthScreen />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><Root /></React.StrictMode>
);

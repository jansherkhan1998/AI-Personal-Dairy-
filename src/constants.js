import {
  Utensils,
  Car,
  Receipt,
  ShoppingBasket,
  ShoppingBag,
  HeartPulse,
  Smartphone,
  Home,
  MoreHorizontal,
  Banknote,
  Landmark,
  CreditCard,
  Wallet,
} from 'lucide-react';

export const CATEGORIES = [
  { id: 'food', label: 'Food & Dining', icon: Utensils, color: '#f97316' },
  { id: 'transport', label: 'Transport & Fuel', icon: Car, color: '#3b82f6' },
  { id: 'bills', label: 'Bills & Utilities', icon: Receipt, color: '#eab308' },
  { id: 'groceries', label: 'Groceries', icon: ShoppingBasket, color: '#22c55e' },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag, color: '#ec4899' },
  { id: 'health', label: 'Health & Medical', icon: HeartPulse, color: '#ef4444' },
  { id: 'mobile', label: 'Mobile & Internet', icon: Smartphone, color: '#06b6d4' },
  { id: 'family', label: 'Family & Home', icon: Home, color: '#a855f7' },
  { id: 'other', label: 'Other', icon: MoreHorizontal, color: '#94a3b8' },
];

export const METHODS = [
  { id: 'cash', label: 'Cash', sub: '', icon: Banknote },
  { id: 'bank', label: 'Bank Transfer', sub: '', icon: Landmark },
  { id: 'card', label: 'Card', sub: '', icon: CreditCard },
  { id: 'wallet', label: 'Mobile Wallet', sub: 'JazzCash / Easypaisa / Raast', icon: Wallet },
];

export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
export const getMethod = (id) => METHODS.find((m) => m.id === id) || METHODS[0];

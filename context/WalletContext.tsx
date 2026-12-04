'use client';

import {
  createContext, useContext, useState, useEffect, useCallback, type ReactNode,
} from 'react';
import {
  AppState, AccountView, IncomePeriod, IncomeCategory, ExpenseCategory, WalletType, RecurringExpense, SavingsGoal,
} from '@/lib/types';
import * as storage from '@/lib/storage';
import { toLocalDateStr } from '@/lib/utils';
import { getSubBalances } from '@/lib/subBalance';
import { useDayKey } from '@/hooks/useDayKey';
import type { TransactionEditData } from '@/lib/storage';

interface WalletContextType extends AppState {
  totalSaldo: number;
  todayIncome: number;
  /** Perubahan total saldo hari ini (income − expense ± koreksi manual). Transfer/realokasi netral. */
  todayDelta: number;
  monthIncome: number;
  monthExpense: number;
  /** false selagi state awal belum selesai dibaca dari localStorage */
  isReady: boolean;
  /** Multi account */
  accounts: AccountView[];
  activeAccountId: string;
  activeAccountName: string;
  /** Pemicu animasi "Selamat Datang" saat pindah/buat akun (key berubah tiap kejadian). */
  welcome: { name: string; key: number } | null;
  switchAccount: (id: string) => void;
  /** Buat akun baru lalu langsung aktif. Return false jika nama tidak valid. */
  addAccount: (name: string, saldoPegangan: number, saldoTabungan: number) => boolean;
  removeAccount: (id: string) => void;
  refreshState: () => void;
  addIncome: (amount: number, period: IncomePeriod, category?: IncomeCategory, note?: string) => void;
  addExpense: (amount: number, note: string, category?: ExpenseCategory, wallet?: WalletType, subCardId?: string) => void;
  transfer: (
    amount: number,
    from: 'pegangan' | 'tabungan',
    to: 'pegangan' | 'tabungan',
    fromSubCardId?: string,
    toSubCardId?: string,
  ) => void;
  editSaldo: (wallet: 'pegangan' | 'tabungan', newAmount: number) => void;
  subBalancesOf: (wallet: WalletType) => AppState['subBalances'];
  addSubCard: (wallet: WalletType, platformSlug: string, accountNumber?: string) => void;
  updateSubCardAccount: (subCardId: string, accountNumber: string) => void;
  deleteSubCard: (subCardId: string) => void;
  reallocateSubCard: (fromSubCardId: string, toSubCardId: string, amount: number) => void;
  /** Pindahkan semua saldo ke Card Tunai (kedua wallet). */
  resetSubCards: () => void;
  updateTransaction: (id: string, data: TransactionEditData) => void;
  deleteTransaction: (id: string) => void;
  /** Re-read state dari localStorage — dipakai pull-to-refresh */
  hardRefresh: () => Promise<void>;
  addRecurring: (data: Omit<RecurringExpense, 'id' | 'createdAt'>) => void;
  toggleRecurring: (id: string) => void;
  deleteRecurring: (id: string) => void;
  addGoal: (data: Omit<SavingsGoal, 'id' | 'createdAt'>) => void;
  updateGoalAmount: (id: string, currentAmount: number) => void;
  deleteGoal: (id: string) => void;
}

const WalletContext = createContext<WalletContextType | null>(null);

function computeStats(state: AppState, today: string) {
  const now = new Date();
  const monthStart = toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1));

  let todayIncome = 0, todayDelta = 0, monthIncome = 0, monthExpense = 0;
  for (const tx of state.transactions) {
    const isToday = tx.date === today;
    if (tx.type === 'income') {
      if (isToday) { todayIncome += tx.amount; todayDelta += tx.amount; }
      if (tx.date >= monthStart) monthIncome += tx.amount;
    }
    if (tx.type === 'expense') {
      if (isToday) todayDelta -= tx.amount;
      if (tx.date >= monthStart) monthExpense += tx.amount;
    }
    if (tx.type === 'adjustment' && isToday) todayDelta += tx.amount;
  }
  return { todayIncome, todayDelta, monthIncome, monthExpense };
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [walletState, setWalletState] = useState<AppState>({
    saldoPegangan: 0, saldoTabungan: 0,
    transactions: [], recurringExpenses: [], savingsGoals: [], subBalances: [],
  });
  const [isReady, setIsReady] = useState(false);
  const [accounts, setAccounts] = useState<AccountView[]>([]);
  const [activeAccountId, setActiveAccountId] = useState(storage.MAIN_ACCOUNT_ID);

  // Sinkronkan wallet + daftar akun + akun aktif dari localStorage
  const syncAll = useCallback(() => {
    setWalletState(storage.getState());
    setAccounts(storage.listAccounts());
    setActiveAccountId(storage.getActiveAccountId());
  }, []);

  useEffect(() => {
    syncAll();
    setIsReady(true);
  }, [syncAll]);

  // Dipanggil setelah onboarding selesai supaya saldo langsung ter-sync
  const refreshState = syncAll;

  const [welcome, setWelcome] = useState<{ name: string; key: number } | null>(null);
  const showWelcome = useCallback((name: string) => {
    setWelcome({ name, key: Date.now() });
  }, []);

  const switchAccount = useCallback((id: string) => {
    storage.switchAccount(id);
    syncAll();
    showWelcome(storage.listAccounts().find(a => a.id === id)?.name ?? '');
  }, [syncAll, showWelcome]);

  const addAccount = useCallback((name: string, saldoPegangan: number, saldoTabungan: number) => {
    const created = storage.createAccount(name, saldoPegangan, saldoTabungan);
    if (created) { syncAll(); showWelcome(created.name); }
    return !!created;
  }, [syncAll, showWelcome]);

  const removeAccount = useCallback((id: string) => {
    storage.deleteAccount(id);
    syncAll();
  }, [syncAll]);

  // Dipanggil oleh pull-to-refresh — re-read dari localStorage dengan
  // delay minimum kecil supaya animasi refresh kerasa natural, bukan
  // instan (yang malah kerasa "tidak ngapa-ngapain").
  const hardRefresh = useCallback(async () => {
    await new Promise((res) => setTimeout(res, 550));
    syncAll();
  }, [syncAll]);

  const addIncome = useCallback((amount: number, period: IncomePeriod, category?: IncomeCategory, note?: string) => {
    setWalletState(storage.addIncome(amount, period, category ?? 'lainnya', note));
  }, []);

  const addExpense = useCallback((amount: number, note: string, category?: ExpenseCategory, wallet?: WalletType, subCardId?: string) => {
    setWalletState(storage.addExpense(amount, note, category ?? 'lainnya', wallet ?? 'pegangan', subCardId));
  }, []);

  const transfer = useCallback((
    amount: number,
    from: 'pegangan' | 'tabungan',
    to: 'pegangan' | 'tabungan',
    fromSubCardId?: string,
    toSubCardId?: string,
  ) => {
    setWalletState(storage.transferFunds(amount, from, to, fromSubCardId, toSubCardId));
  }, []);

  const editSaldo = useCallback((wallet: 'pegangan' | 'tabungan', newAmount: number) => {
    setWalletState(storage.editSaldo(wallet, newAmount));
  }, []);

  const subBalancesOf = useCallback((wallet: WalletType) => {
    return getSubBalances(walletState, wallet);
  }, [walletState]);

  const addSubCard = useCallback((wallet: WalletType, platformSlug: string, accountNumber?: string) => {
    setWalletState(storage.addSubBalanceCard(wallet, platformSlug, accountNumber));
  }, []);

  const updateSubCardAccount = useCallback((subCardId: string, accountNumber: string) => {
    setWalletState(storage.updateSubBalanceAccount(subCardId, accountNumber));
  }, []);

  const deleteSubCard = useCallback((subCardId: string) => {
    setWalletState(storage.deleteSubBalanceCard(subCardId));
  }, []);

  const reallocateSubCard = useCallback((fromSubCardId: string, toSubCardId: string, amount: number) => {
    setWalletState(storage.reallocateSubCard(fromSubCardId, toSubCardId, amount));
  }, []);

  const resetSubCards = useCallback(() => {
    setWalletState(storage.resetSubBalances());
  }, []);

  const updateTransaction = useCallback((id: string, data: TransactionEditData) => {
    setWalletState(storage.updateTransaction(id, data));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setWalletState(storage.deleteTransaction(id));
  }, []);

  const addRecurring = useCallback((data: Omit<RecurringExpense, 'id' | 'createdAt'>) => {
    setWalletState(storage.addRecurring(data));
  }, []);

  const toggleRecurring = useCallback((id: string) => {
    setWalletState(storage.toggleRecurring(id));
  }, []);

  const deleteRecurring = useCallback((id: string) => {
    setWalletState(storage.deleteRecurring(id));
  }, []);

  const addGoal = useCallback((data: Omit<SavingsGoal, 'id' | 'createdAt'>) => {
    setWalletState(storage.addGoal(data));
  }, []);

  const updateGoalAmount = useCallback((id: string, currentAmount: number) => {
    setWalletState(storage.updateGoalAmount(id, currentAmount));
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setWalletState(storage.deleteGoal(id));
  }, []);

  const dayKey = useDayKey();
  const stats = computeStats(walletState, dayKey);
  const activeAccountName = accounts.find(a => a.id === activeAccountId)?.name ?? '';

  return (
    <WalletContext.Provider value={{
      ...walletState,
      totalSaldo: walletState.saldoPegangan + walletState.saldoTabungan,
      ...stats,
      isReady,
      accounts, activeAccountId, activeAccountName, welcome,
      switchAccount, addAccount, removeAccount,
      refreshState,
      hardRefresh,
      addIncome, addExpense, transfer, editSaldo,
      subBalancesOf, addSubCard, updateSubCardAccount, deleteSubCard, reallocateSubCard, resetSubCards,
      updateTransaction, deleteTransaction,
      addRecurring, toggleRecurring, deleteRecurring,
      addGoal, updateGoalAmount, deleteGoal,
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextType {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used within WalletProvider');
  return ctx;
}
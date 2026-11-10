import '@/styles/shared.css';
import '@/styles/back-btn.css';
import '@/styles/sheet.css';
import '@/styles/subbalance.css';
import '@/styles/numpad.css';
import { WalletProvider } from '@/context/WalletContext';
import AppShell from '@/components/AppShell';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <WalletProvider>
      <AppShell>{children}</AppShell>
    </WalletProvider>
  );
}

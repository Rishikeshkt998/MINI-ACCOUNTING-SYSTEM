import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginPage } from './features/auth/LoginPage';
import { AppShellTemplate } from './components/templates/AppShellTemplate';
import { VoucherConsolePage } from './features/voucher/VoucherConsolePage';
import { VoucherFormPage } from './features/voucher/VoucherFormPage';
import { VoucherViewPage } from './features/voucher/VoucherViewPage';
import { PartiesPage } from './features/masters/PartiesPage';
import { ItemsPage } from './features/masters/ItemsPage';
import { AccountsPage } from './features/masters/AccountsPage';
import { TaxesPage } from './features/masters/TaxesPage';
import { RolesPage } from './features/admin/RolesPage';
import { PeriodPage } from './features/admin/PeriodPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { AuditLogPage } from './features/audit/AuditLogPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<AppShellTemplate />}>
            <Route path="/vouchers" element={<VoucherConsolePage />} />
            <Route path="/vouchers/new" element={<VoucherFormPage />} />
            <Route path="/vouchers/:id/edit" element={<VoucherFormPage />} />
            <Route path="/vouchers/:id" element={<VoucherViewPage />} />
            <Route path="/masters/parties" element={<PartiesPage />} />
            <Route path="/masters/items" element={<ItemsPage />} />
            <Route path="/masters/accounts" element={<AccountsPage />} />
            <Route path="/masters/taxes" element={<TaxesPage />} />
            <Route path="/admin/roles" element={<RolesPage />} />
            <Route path="/admin/period" element={<PeriodPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/audit" element={<AuditLogPage />} />
            <Route path="*" element={<Navigate to="/vouchers" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppProvider, useApp } from './context/AppContext';
import { OhisChatWidget } from './components/OhisChatWidget';
import { ToastBanner } from './components/ToastBanner';
import { HomePage } from './pages/HomePage';
import { ServiceCataloguePage } from './pages/ServiceCataloguePage';
import { ServiceDetailsPage } from './pages/ServiceDetailsPage';
import { RequestSubmissionPage } from './pages/RequestSubmissionPage';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { MessagingPage } from './pages/MessagingPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function AppRouter() {
  const { route } = useApp();

  const renderPage = () => {
    switch (route) {
      case 'catalogue':
        return <ServiceCataloguePage />;
      case 'service-details':
        return <ServiceDetailsPage />;
      case 'request':
        return <RequestSubmissionPage />;
      case 'customer-dashboard':
        return <CustomerDashboardPage />;
      case 'order-tracking':
        return <OrderTrackingPage />;
      case 'quotations':
        return <QuotationsPage />;
      case 'payments':
        return <PaymentsPage />;
      case 'messaging':
        return <MessagingPage />;
      case 'admin-dashboard':
        return <AdminDashboardPage />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

  return (
    <div key={route} className="ohis-page-enter">
      {renderPage()}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
      <OhisChatWidget />
      <ToastBanner />
    </AppProvider>
  );
}

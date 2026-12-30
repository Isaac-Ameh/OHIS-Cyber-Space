/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AuthBridgeProvider } from './context/AuthBridge';
import { AppProvider, useApp } from './context/AppContext';
import { AuthGate } from './components/AuthGate';
import { OhisChatWidget } from './components/OhisChatWidget';
import { ToastBanner } from './components/ToastBanner';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { AboutPage } from './pages/AboutPage';
import { PoliciesPage } from './pages/PoliciesPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { TermsOfServicePage } from './pages/TermsOfServicePage';
import { ContactSupportPage } from './pages/ContactSupportPage';
import { ServiceCataloguePage } from './pages/ServiceCataloguePage';
import { ServiceDetailsPage } from './pages/ServiceDetailsPage';
import { RequestSubmissionPage } from './pages/RequestSubmissionPage';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { MyFilesPage } from './pages/MyFilesPage';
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
      case 'how-it-works':
        return <HowItWorksPage />;
      case 'about':
        return <AboutPage />;
      case 'policies':
        return <PoliciesPage />;
      case 'privacy':
        return <PrivacyPolicyPage />;
      case 'terms':
        return <TermsOfServicePage />;
      case 'contact-support':
        return <ContactSupportPage />;
      case 'request':
        return <RequestSubmissionPage />;
      case 'customer-dashboard':
        return (
          <AuthGate>
            <CustomerDashboardPage />
          </AuthGate>
        );
      case 'order-tracking':
        return (
          <AuthGate>
            <OrderTrackingPage />
          </AuthGate>
        );
      case 'my-files':
        return (
          <AuthGate>
            <MyFilesPage />
          </AuthGate>
        );
      case 'quotations':
        return (
          <AuthGate>
            <QuotationsPage />
          </AuthGate>
        );
      case 'payments':
        return (
          <AuthGate>
            <PaymentsPage />
          </AuthGate>
        );
      case 'messaging':
        return (
          <AuthGate>
            <MessagingPage />
          </AuthGate>
        );
      case 'admin-dashboard':
        return (
          <AuthGate
            requireAdmin
            title="Sign in to OHIS Cyber Space Administration"
            subtitle="Owner or authorised staff sign-in is required to manage incoming orders, pricing rules, and customer escalations."
          >
            <AdminDashboardPage />
          </AuthGate>
        );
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
    <AuthBridgeProvider>
      <AppProvider>
        <AppRouter />
        <OhisChatWidget />
        <ToastBanner />
      </AppProvider>
    </AuthBridgeProvider>
  );
}

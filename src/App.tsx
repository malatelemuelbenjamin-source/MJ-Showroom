import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary, UiFeedbackProvider } from './components/common/UiPrimitives';
import { AuthProvider } from './context/AuthContext';
import { ShowroomProvider } from './context/ShowroomContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout } from './components/layout/AdminLayout';

// Public Showroom Pages
import { HomePage } from './pages/public/HomePage';
import { CatalogPage } from './pages/public/CatalogPage';
import { ProductDetailPage } from './pages/public/ProductDetailPage';
import { ServicesPage } from './pages/public/ServicesPage';
import { PortfolioDetailPage, PortfolioPage } from './pages/public/PortfolioPage';
import { AboutPage, ContactPage } from './pages/public/AboutAndContactPages';
import { QuotationRequestPage } from './pages/public/QuotationRequestPage';
import { BookingPage } from './pages/public/BookingPage';
import { AccountPage } from './pages/public/AccountPage';

// Admin Management Pages
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminCatalogManager } from './pages/admin/AdminCatalogManager';
import { AdminServicesAndPortfolio } from './pages/admin/AdminServicesAndPortfolio';
import { AdminQuotationsPage } from './pages/admin/AdminQuotationsPage';
import { AdminBookingsPage, AdminInquiriesPage } from './pages/admin/AdminBookingsAndInquiries';
import {
  AdminFinancePage,
  AdminInventoryPage,
  AdminProjectsPage,
} from './pages/admin/AdminOperationsPages';
import {
  AdminCustomersAndStaffPage,
  AdminSettingsPage,
  AdminSetupWizardPage,
} from './pages/admin/AdminTeamSettingsWizard';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <UiFeedbackProvider>
        <AuthProvider>
          <ShowroomProvider>
            <BrowserRouter>
              <ScrollToTop />
              <Routes>
                {/* Public Digital Showroom Routes */}
                <Route element={<PublicLayout />}>
                  <Route index element={<HomePage />} />
                  <Route path="catalog" element={<CatalogPage />} />
                  <Route path="catalog/:slug" element={<ProductDetailPage />} />
                  <Route path="services" element={<ServicesPage />} />
                  <Route path="portfolio" element={<PortfolioPage />} />
                  <Route path="portfolio/:id" element={<PortfolioDetailPage />} />
                  <Route path="about" element={<AboutPage />} />
                  <Route path="contact" element={<ContactPage />} />
                  <Route path="quotation" element={<QuotationRequestPage />} />
                  <Route path="booking" element={<BookingPage />} />
                  <Route path="account" element={<AccountPage />} />
                </Route>

                {/* Protected Admin & Operations Dashboard Routes */}
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="products" element={<AdminCatalogManager />} />
                  <Route path="services" element={<AdminServicesAndPortfolio />} />
                  <Route path="quotations" element={<AdminQuotationsPage />} />
                  <Route path="bookings" element={<AdminBookingsPage />} />
                  <Route path="inquiries" element={<AdminInquiriesPage />} />
                  <Route path="inventory" element={<AdminInventoryPage />} />
                  <Route path="projects" element={<AdminProjectsPage />} />
                  <Route path="finance" element={<AdminFinancePage />} />
                  <Route path="customers" element={<AdminCustomersAndStaffPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                  <Route path="setup" element={<AdminSetupWizardPage />} />
                </Route>

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </ShowroomProvider>
        </AuthProvider>
      </UiFeedbackProvider>
    </ErrorBoundary>
  );
}

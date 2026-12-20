import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RootLayout } from '@/layouts/RootLayout';

// Helper function to handle chunk loading errors
const lazyRetry = (componentImport: () => Promise<any>) =>
  lazy(async () => {
    const pageHasAlreadyBeenForceRefreshed = JSON.parse(
      window.sessionStorage.getItem('page-has-been-force-refreshed') || 'false'
    );

    try {
      const component = await componentImport();
      window.sessionStorage.setItem('page-has-been-force-refreshed', 'false');
      return component;
    } catch (error) {
      if (!pageHasAlreadyBeenForceRefreshed) {
        // Reload the page once to get the latest chunks
        window.sessionStorage.setItem('page-has-been-force-refreshed', 'true');
        window.location.reload();
      }
      // If the page has already been reloaded, throw the error
      throw error;
    }
  });

// Route components are split so the storefront only downloads the active page.
// Updated: 2026-12-05 - Fixed chunk loading with stable hashes
const HomePage = lazyRetry(() => import('@/pages/HomePage/HomePage').then((module) => ({ default: module.HomePage })));
const CatalogPage = lazyRetry(() => import('@/pages/CatalogPage/CatalogPage').then((module) => ({ default: module.CatalogPage })));
const CategoryPage = lazyRetry(() => import('@/pages/CategoryPage/CategoryPage').then((module) => ({ default: module.CategoryPage })));
const ProductPage = lazyRetry(() => import('@/pages/ProductPage/ProductPage').then((module) => ({ default: module.ProductPage })));
const BundlesPage = lazyRetry(() => import('@/pages/BundlesPage/BundlesPage').then((module) => ({ default: module.BundlesPage })));
const BundleDetailPage = lazyRetry(() => import('@/pages/BundleDetailPage/BundleDetailPage').then((module) => ({ default: module.BundleDetailPage })));
const CampaignsPage = lazyRetry(() => import('@/pages/CampaignsPage/CampaignsPage').then((module) => ({ default: module.CampaignsPage })));
const CartPage = lazyRetry(() => import('@/pages/CartPage/CartPage').then((module) => ({ default: module.CartPage })));
const FavoritesPage = lazyRetry(() => import('@/pages/FavoritesPage/FavoritesPage').then((module) => ({ default: module.FavoritesPage })));
const CheckoutPage = lazyRetry(() => import('@/pages/CheckoutPage/CheckoutPage').then((module) => ({ default: module.CheckoutPage })));
const AuthPage = lazyRetry(() => import('@/pages/AuthPage').then((module) => ({ default: module.AuthPage })));
const ForgotPasswordPage = lazyRetry(() => import('@/pages/ForgotPasswordPage').then((module) => ({ default: module.ForgotPasswordPage })));
const GoogleCallbackPage = lazyRetry(() => import('@/pages/GoogleCallbackPage').then((module) => ({ default: module.GoogleCallbackPage })));
const ProfilePage = lazyRetry(() => import('@/pages/ProfilePage/ProfilePage').then((module) => ({ default: module.ProfilePage })));
const ProfilePreferencesPage = lazyRetry(() => import('@/pages/ProfilePreferencesPage/ProfilePreferencesPage').then((module) => ({ default: module.ProfilePreferencesPage })));
const OrderHistoryPage = lazyRetry(() => import('@/pages/OrderHistoryPage/OrderHistoryPage').then((module) => ({ default: module.OrderHistoryPage })));
const OrderDetailPage = lazyRetry(() => import('@/pages/OrderDetailPage/OrderDetailPage').then((module) => ({ default: module.OrderDetailPage })));
const AboutPage = lazyRetry(() => import('@/pages/AboutPage/AboutPage').then((module) => ({ default: module.AboutPage })));
const ContactsPage = lazyRetry(() => import('@/pages/ContactsPage/ContactsPage').then((module) => ({ default: module.ContactsPage })));
const DeliveryPage = lazyRetry(() => import('@/pages/DeliveryPage/DeliveryPage').then((module) => ({ default: module.DeliveryPage })));
const InstallmentPage = lazyRetry(() => import('@/pages/InstallmentPage/InstallmentPage').then((module) => ({ default: module.InstallmentPage })));
const TermsPage = lazyRetry(() => import('@/pages/LegalPages/TermsPage').then((module) => ({ default: module.TermsPage })));
const PrivacyPage = lazyRetry(() => import('@/pages/LegalPages/PrivacyPage').then((module) => ({ default: module.PrivacyPage })));
const WriteReviewPage = lazyRetry(() => import('@/pages/WriteReviewPage').then((module) => ({ default: module.WriteReviewPage })));
const NotFoundPage = lazyRetry(() => import('@/pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })));
const AdminVerify2FAPage = lazyRetry(() => import('@/pages/AdminVerify2FAPage').then((module) => ({ default: module.AdminVerify2FAPage })));
const AdminLayout = lazyRetry(() => import('@/layouts/AdminLayout').then((module) => ({ default: module.AdminLayout })));
const AdminRoute = lazyRetry(() => import('@/components/AdminRoute').then((module) => ({ default: module.AdminRoute })));
import { AuthRoute } from '@/components/AuthRoute/AuthRoute';
import { PaymentResultPage } from '@/pages/PaymentResultPage';

const DashboardPage = lazyRetry(() => import('@/pages/admin/DashboardPage/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const ProductsPage = lazyRetry(() => import('@/pages/admin/ProductsPage/ProductsPage').then((module) => ({ default: module.ProductsPage })));
const ProductCreatePage = lazyRetry(() => import('@/pages/admin/ProductsPage/ProductCreatePage').then((module) => ({ default: module.ProductCreatePage })));
const ProductEditPage = lazyRetry(() => import('@/pages/admin/ProductsPage/ProductEditPage').then((module) => ({ default: module.ProductEditPage })));
const CategoriesPage = lazyRetry(() => import('@/pages/admin/CategoriesPage/CategoriesPage').then((module) => ({ default: module.CategoriesPage })));
const CategoryCreatePage = lazyRetry(() => import('@/pages/admin/CategoriesPage/CategoryCreatePage').then((module) => ({ default: module.CategoryCreatePage })));
const CategoryEditPage = lazyRetry(() => import('@/pages/admin/CategoriesPage/CategoryEditPage').then((module) => ({ default: module.CategoryEditPage })));
const OrdersPage = lazyRetry(() => import('@/pages/admin/OrdersPage/OrdersPage').then((module) => ({ default: module.OrdersPage })));
const CustomersPage = lazyRetry(() => import('@/pages/admin/CustomersPage/CustomersPage').then((module) => ({ default: module.CustomersPage })));
const WarehousePage = lazyRetry(() => import('@/pages/admin/WarehousePage/WarehousePage').then((module) => ({ default: module.WarehousePage })));
const BundlesAdminPage = lazyRetry(() => import('@/pages/admin/BundlesAdminPage/BundlesAdminPage').then((module) => ({ default: module.BundlesAdminPage })));
const RecommendationsAdminPage = lazyRetry(() => import('@/pages/admin/RecommendationsAdminPage/RecommendationsAdminPage').then((module) => ({ default: module.RecommendationsAdminPage })));
const CampaignsAdminPage = lazyRetry(() => import('@/pages/admin/CampaignsAdminPage/CampaignsAdminPage').then((module) => ({ default: module.CampaignsAdminPage })));
const ReviewsAdminPage = lazyRetry(() => import('@/pages/admin/ReviewsAdminPage/ReviewsAdminPage').then((module) => ({ default: module.ReviewsAdminPage })));
const EmployeesPage = lazyRetry(() => import('@/pages/admin/EmployeesPage/EmployeesPage').then((module) => ({ default: module.EmployeesPage })));
const AnalyticsPage = lazyRetry(() => import('@/pages/admin/AnalyticsPage/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })));
const FinancePage = lazyRetry(() => import('@/pages/admin/FinancePage/FinancePage').then((module) => ({ default: module.FinancePage })));
const SettingsPage = lazyRetry(() => import('@/pages/admin/SettingsPage/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const StoreInfoAdminPage = lazyRetry(() => import('@/pages/admin/StoreInfoAdminPage/StoreInfoAdminPage').then((module) => ({ default: module.StoreInfoAdminPage })));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      // Home
      {
        index: true,
        element: <HomePage />,
      },

      // Catalog & Products
      {
        path: 'catalog',
        element: <CatalogPage />,
      },
      {
        path: 'catalog/school-supplies',
        element: <Navigate to="/catalog/backpacks" replace />,
      },
      {
        path: 'catalog/:slug',
        element: <CategoryPage />,
      },
      {
        path: 'product/:slug',
        element: <ProductPage />,
      },

      // Bundles
      {
        path: 'bundles',
        element: <BundlesPage />,
      },
      {
        path: 'bundles/:slug',
        element: <BundleDetailPage />,
      },

      // Campaigns
      {
        path: 'campaigns',
        element: <CampaignsPage />,
      },

      // Shopping
      {
        path: 'cart',
        element: <CartPage />,
      },
      {
        path: 'favorites',
        element: <FavoritesPage />,
      },
      {
        path: 'checkout',
        element: <AuthRoute redirectToLoginOnMobile><CheckoutPage /></AuthRoute>,
      },

      // Auth pages (legacy redirects for old URLs)
      { path: 'login', element: <Navigate to="/auth?tab=login" replace /> },
      { path: 'register', element: <Navigate to="/auth?tab=register" replace /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'auth/google/callback', element: <GoogleCallbackPage /> },

      // Profile
      {
        path: 'profile',
        element: <AuthRoute><ProfilePage /></AuthRoute>,
      },
      {
        path: 'profile/settings',
        element: <AuthRoute><ProfilePreferencesPage /></AuthRoute>,
      },
      {
        path: 'profile/orders',
        element: <AuthRoute><OrderHistoryPage /></AuthRoute>,
      },
      {
        path: 'profile/orders/:orderId',
        element: <AuthRoute><OrderDetailPage /></AuthRoute>,
      },

      // Info Pages
      {
        path: 'about',
        element: <AboutPage />,
      },
      {
        path: 'contacts',
        element: <ContactsPage />,
      },
      {
        path: 'delivery',
        element: <DeliveryPage />,
      },
      {
        path: 'installment',
        element: <InstallmentPage />,
      },
      {
        path: 'terms',
        element: <TermsPage />,
      },
      {
        path: 'privacy',
        element: <PrivacyPage />,
      },

      // Reviews
      {
        path: 'write-review',
        element: <WriteReviewPage />,
      },

      // 404 - catch all
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
  {
    path: '/payment/success',
    element: <PaymentResultPage variant="success" />,
  },
  {
    path: '/payment/failed',
    element: <PaymentResultPage variant="failed" />,
  },
  ...(import.meta.env.DEV ? [{ path: '/finance-preview', element: <FinancePage preview /> }] : []),
  // Auth routes (outside RootLayout - no header, footer, scroll-to-top, AI chat)
  {
    path: '/auth',
    element: <AuthPage />,
  },
  // Admin routes (outside RootLayout)
  {
    path: '/admin/verify-2fa',
    element: <AdminVerify2FAPage />,
  },
  // Protected admin routes
  {
    path: '/admin',
    element: (
      <AdminRoute>
        <AdminLayout />
      </AdminRoute>
    ),
    children: [
      {
        index: true,
        element: <DashboardPage />,
      },
      {
        path: 'products',
        element: <ProductsPage />,
      },
      {
        path: 'products/create',
        element: <ProductCreatePage />,
      },
      {
        path: 'products/:id/edit',
        element: <ProductEditPage />,
      },
      {
        path: 'categories',
        element: <CategoriesPage />,
      },
      {
        path: 'categories/create',
        element: <CategoryCreatePage />,
      },
      {
        path: 'categories/:id/edit',
        element: <CategoryEditPage />,
      },
      {
        path: 'orders',
        element: <OrdersPage />,
      },
      {
        path: 'customers',
        element: <CustomersPage />,
      },
      {
        path: 'warehouse',
        element: <WarehousePage />,
      },
      {
        path: 'bundles',
        element: <BundlesAdminPage />,
      },
      {
        path: 'recommendations',
        element: <RecommendationsAdminPage />,
      },
      {
        path: 'campaigns',
        element: <CampaignsAdminPage />,
      },
      {
        path: 'reviews',
        element: <ReviewsAdminPage />,
      },
      {
        path: 'employees',
        element: <EmployeesPage />,
      },
      {
        path: 'analytics',
        element: <AnalyticsPage />,
      },
      {
        path: 'finance',
        element: <FinancePage />,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
      {
        path: 'store-info',
        element: <StoreInfoAdminPage />,
      },
    ],
  },
]);

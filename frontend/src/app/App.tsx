import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense } from 'react';
import { RouterProvider } from 'react-router-dom';
import { LocaleProvider } from '@/contexts/LocaleContext';
import { AIAssistantProvider } from '@/contexts/AIAssistantContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { router } from '@/router/router';
import { LoadingState } from '@/components/LoadingState';
import { ToastContainer } from '@/components/ToastContainer/ToastContainer';
import { installPublicStorefrontCache } from './publicStorefrontCache';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes (ранее cacheTime)
      retry: 2,
      refetchOnWindowFocus: false,
      refetchOnMount: true,
      refetchOnReconnect: false,
    },
  },
});

installPublicStorefrontCache(queryClient);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LocaleProvider>
          <ToastProvider>
            <AIAssistantProvider>
              <Suspense fallback={<LoadingState variant="global" />}>
                <RouterProvider router={router} />
              </Suspense>
              <ToastContainer />
            </AIAssistantProvider>
          </ToastProvider>
        </LocaleProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

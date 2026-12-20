import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FinancePage } from './FinancePage';
import '@/styles/index.css';

const root = document.getElementById('root');
if (root) createRoot(root).render(
  <QueryClientProvider client={new QueryClient()}><FinancePage preview /></QueryClientProvider>,
);

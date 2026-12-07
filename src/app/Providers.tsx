'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider } from '../context/AppContext';
import { TeamProvider } from '../context/TeamContext';
import Layout from '../components/Layout';
import DataLoader from './DataLoader';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Queries only feed the first load (and the reload after a failed
        // save); afterwards the stores are the source of truth and save their
        // own changes (src/store/sync.ts). No automatic refetching.
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: 1,
      },
    },
  });
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <TeamProvider>
          <Layout>
            <DataLoader>{children}</DataLoader>
          </Layout>
        </TeamProvider>
      </AppProvider>
    </QueryClientProvider>
  );
}

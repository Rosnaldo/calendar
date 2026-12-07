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
        // Queries feed the first load, the reload after a failed save and the
        // refetch after each successful save (DataLoader's refetchCollections).
        // The stores save their own changes (src/store/sync.ts); nothing else
        // refetches automatically.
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

'use client';

import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider } from '../context/AppContext';
import { TeamProvider } from '../context/TeamContext';
import Layout from '../components/Layout';
import SessionExpiredModal from '../components/SessionExpiredModal';
import { authClient } from '../lib/authClient';
import { useSession } from '../lib/session';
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

  // Also renews the session cookie when due. On failure: visitor (view only).
  useEffect(() => {
    authClient
      .getSession()
      .then(({ data }) => useSession.setState({ loggedIn: !!data }))
      .catch(() => useSession.setState({ loggedIn: false }));
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <TeamProvider>
          <Layout>
            <DataLoader>{children}</DataLoader>
          </Layout>
        </TeamProvider>
      </AppProvider>
      <SessionExpiredModal />
    </QueryClientProvider>
  );
}

'use client';

import dynamic from 'next/dynamic';

// The app is a client-side SPA (stores, drag and drop, browser-only APIs), so
// it renders only in the browser, as the previous Vite version did.
const Providers = dynamic(() => import('./Providers'), { ssr: false });

export default function AppShell({ children }: { children: React.ReactNode }) {
  return <Providers>{children}</Providers>;
}

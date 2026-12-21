import AppShell from '../AppShell';

/** The app's pages. Public: visitors view, logged-in users edit (see useCanEdit). */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}

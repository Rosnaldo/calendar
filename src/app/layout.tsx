import type { Metadata } from 'next';
import AppShell from './AppShell';
import '../index.css';

export const metadata: Metadata = {
  title: 'Agenda de Equipes',
  description:
    'Calendário para gestão de múltiplas equipes com tarefas ao longo do dia, drag-and-drop e validação de overlap de horários.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

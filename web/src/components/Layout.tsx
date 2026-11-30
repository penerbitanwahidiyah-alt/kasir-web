import type { ReactNode } from 'react';

type LayoutProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
};

// Hanya header halaman + isi. Sidebar dan auth ada di AppShell.
export default function Layout({ title, subtitle, action, children }: LayoutProps) {
  return (
    <>
      <header className="page-header">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="page-body">{children}</div>
    </>
  );
}

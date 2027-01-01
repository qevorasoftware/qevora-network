'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../lib/auth';

const NAV = [
  { href: '/', label: 'Overview' },
  { href: '/websites', label: 'My Websites' },
  { href: '/domains', label: 'Domains' },
  { href: '/storage', label: 'Storage' },
  { href: '/nodes', label: 'Nodes' },
  { href: '/databases', label: 'Databases' },
  { href: '/backups', label: 'Backups' },
  { href: '/analytics', label: 'Analytics' },
  { href: '/settings', label: 'Settings' },
];

export const Shell = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-8">
            <Link href="/" className="text-lg font-semibold text-indigo-700">
              Qevora Network
            </Link>
            <span className="badge-local">local mode</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600">{user?.email}</span>
            <button onClick={handleLogout} className="btn-secondary">
              Sign out
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl gap-8 px-6 py-8">
        <nav className="hidden w-48 shrink-0 space-y-1 md:block">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${pathname === item.href ? 'nav-link-active' : ''}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <main className="min-w-0 flex-1 space-y-6">{children}</main>
      </div>
    </div>
  );
};

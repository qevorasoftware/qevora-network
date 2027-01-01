'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '../../components/shell';
import { useAuth } from '../../lib/auth';
import { api } from '../../lib/api';

export default function SettingsPage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  if (!user) return null;

  return (
    <Shell>
      <div className="card max-w-lg">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <div className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Email</span>
            <span className="font-medium">{user.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Role</span>
            <span className="font-medium">{user.role}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Mode</span>
            <span className="badge-local">local (no public DNS/SSL)</span>
          </div>
          <button onClick={() => logout()} className="btn-secondary">Sign out</button>
        </div>
      </div>
    </Shell>
  );
}

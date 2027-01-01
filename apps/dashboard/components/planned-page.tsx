'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '../components/shell';
import { useAuth } from '../lib/auth';

/**
 * Placeholder page for features that are planned but not implemented yet.
 * Spec §14: do not display controls that are not implemented; mark planned
 * functionality as planned/disabled rather than presenting fake controls.
 */
export const PlannedPage = ({ title, description }: { title: string; description: string }) => {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  if (!user) return null;

  return (
    <Shell>
      <div className="card">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-3 text-sm text-slate-600">{description}</p>
        <p className="mt-4">
          <span className="badge-planned">planned — not implemented in local MVP</span>
        </p>
        <p className="mt-3 text-xs text-slate-400">
          This page intentionally shows no controls until the feature is implemented and tested.
        </p>
      </div>
    </Shell>
  );
};

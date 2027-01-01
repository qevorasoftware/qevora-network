'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Shell } from '../components/shell';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';

interface WebsiteSummary {
  website: { id: string; name: string; slug: string; status: string };
  previewPath: string;
}

export default function OverviewPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [websites, setWebsites] = useState<WebsiteSummary[]>([]);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      api
        .get<{ items: WebsiteSummary[] }>('/api/v1/websites')
        .then((result) => setWebsites(result.items))
        .catch(() => setWebsites([]));
    }
  }, [user]);

  if (!user) return null;

  return (
    <Shell>
      <div className="card">
        <h1 className="text-2xl font-semibold">Overview</h1>
        <p className="mt-2 text-sm text-slate-600">
          Local control plane for your Qevora Network. Everything below runs on this
          machine; public DNS, SSL, and multi-node hosting are not configured.
        </p>
        <div className="mt-4 flex gap-3">
          <Link href="/websites/new" className="btn-primary">
            Create website
          </Link>
          <a href="/preview" className="btn-secondary">
            Preview routes
          </a>
        </div>
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold">Your websites</h2>
        {websites.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No websites yet. <Link href="/websites/new" className="text-indigo-600">Create your first one.</Link>
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {websites.map((item) => (
              <li key={item.website.id} className="flex items-center justify-between py-3">
                <div>
                  <Link href={`/websites/${item.website.id}`} className="font-medium text-indigo-700">
                    {item.website.name}
                  </Link>
                  <span className="ml-2 text-sm text-slate-500">{item.website.slug}</span>
                </div>
                <span className={`badge-${item.website.status}`}>{item.website.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  );
}

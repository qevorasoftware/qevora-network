'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Shell } from '../../components/shell';
import { useAuth } from '../../lib/auth';
import { api } from '../../lib/api';

interface WebsiteSummary {
  website: { id: string; name: string; slug: string; status: string; createdAt: number };
  previewPath: string;
}

export default function WebsitesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<WebsiteSummary[]>([]);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      api
        .get<{ items: WebsiteSummary[] }>('/api/v1/websites')
        .then((result) => setItems(result.items))
        .catch(() => setItems([]));
    }
  }, [user]);

  if (!user) return null;

  return (
    <Shell>
      <div className="card">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">My Websites</h1>
          <Link href="/websites/new" className="btn-primary">New website</Link>
        </div>
        {items.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No websites yet.</p>
        ) : (
          <div className="mt-4 overflow-hidden rounded-md border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-2 font-medium">Name</th>
                  <th className="px-4 py-2 font-medium">Slug</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.website.id}>
                    <td className="px-4 py-3">
                      <Link href={`/websites/${item.website.id}`} className="text-indigo-700 hover:underline">
                        {item.website.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.website.slug}</td>
                    <td className="px-4 py-3">
                      <span className={`badge-${item.website.status}`}>{item.website.status}</span>
                    </td>
                    <td className="px-4 py-3">
                      <a href={item.previewPath} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
                        Open
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Shell>
  );
}

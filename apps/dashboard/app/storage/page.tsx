'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '../../components/shell';
import { useAuth } from '../../lib/auth';
import { api } from '../../lib/api';

interface StorageUsage {
  usage: { websiteId: string; bytes: number; objects: number; deployments: number };
  capacity: { physicalBytes: number; usableBytes: number; replicationFactor: number; note: string };
}

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function StoragePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<StorageUsage | null>(null);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      api.get<StorageUsage>('/api/v1/storage/usage')
        .then(setData)
        .catch(() => setData(null));
    }
  }, [user]);

  if (!user) return null;

  return (
    <Shell>
      <div className="card">
        <h1 className="text-2xl font-semibold">Storage</h1>
        {!data ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : (
          <div className="mt-4 space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-md border border-slate-200 p-4">
                <p className="text-slate-500">Deployed data</p>
                <p className="text-lg font-semibold">{formatBytes(data.usage.bytes)}</p>
              </div>
              <div className="rounded-md border border-slate-200 p-4">
                <p className="text-slate-500">Objects stored</p>
                <p className="text-lg font-semibold">{data.usage.objects}</p>
              </div>
              <div className="rounded-md border border-slate-200 p-4">
                <p className="text-slate-500">Deployments</p>
                <p className="text-lg font-semibold">{data.usage.deployments}</p>
              </div>
            </div>
            <div className="rounded-md border border-slate-200 p-4">
              <p className="text-slate-500">Capacity (local demo backend)</p>
              <p className="mt-1">
                Physical: <span className="font-semibold">{formatBytes(data.capacity.physicalBytes)}</span> ·
                Usable: <span className="font-semibold">{formatBytes(data.capacity.usableBytes)}</span> ·
                Replication factor: <span className="font-semibold">{data.capacity.replicationFactor}</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">{data.capacity.note}</p>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '../../../components/shell';
import { useAuth } from '../../../lib/auth';
import { api, ApiError } from '../../../lib/api';

export default function NewWebsitePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.post('/api/v1/websites', { name });
      router.push('/websites');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create website');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <Shell>
      <div className="card max-w-lg">
        <h1 className="text-2xl font-semibold">Create website</h1>
        <p className="mt-2 text-sm text-slate-500">
          A slug is generated from the name. You can upload a static ZIP next.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium">Name</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="my-static-site"
              maxLength={80}
              required
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Creating…' : 'Create'}
          </button>
        </form>
      </div>
    </Shell>
  );
}

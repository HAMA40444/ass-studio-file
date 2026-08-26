import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, useEffect } from 'react';
import { issueLicenses, getLicenses, revokeLicense } from '../lib/license.functions';
import { Button } from '@/components/ui/button';
import { Trash2, KeyRound } from 'lucide-react';

export const Route = createFileRoute('/license-admin')({
  component: LicenseAdmin,
});

type DbKey = { key: string; is_active: boolean; created_at: string; last_used_at: string | null };

function LicenseAdmin() {
  const [password, setPassword] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [keys, setKeys] = useState<DbKey[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(1);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await getLicenses({ data: { password } });
      if (res.ok) {
        setLoggedIn(true);
        setKeys(res.keys || []);
      } else {
        setError('وشەی نهێنی هەڵەیە یان کێشەیەک هەیە بە داتابەیسەکەوە.');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setBusy(true);
    try {
      const res = await issueLicenses({ data: { password, count, plan: 'pro', days: 365 } });
      if (res.ok) {
        const updated = await getLicenses({ data: { password } });
        if (updated.ok) setKeys(updated.keys || []);
      } else {
        setError(res.error || 'Failed to generate');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(key: string) {
    if (!confirm('ئایا دڵنیایت دەتەوێت ئەم کلیلە بلۆک بکەیت؟')) return;
    setBusy(true);
    try {
      const res = await revokeLicense({ data: { password, key } });
      if (res.ok) {
        const updated = await getLicenses({ data: { password } });
        if (updated.ok) setKeys(updated.keys || []);
      } else {
        setError(res.error || 'Failed to revoke');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!loggedIn) {
    return (
      <div className='flex min-h-screen items-center justify-center p-4'>
        <form onSubmit={login} className='w-full max-w-sm p-6 bg-surface-raised rounded-xl border border-border-strong'>
          <h1 className='text-2xl font-bold mb-6 text-center'>بەشی Owner</h1>
          {error && <div className='mb-4 text-red-500 text-sm'>{error}</div>}
          <input
            type='password'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder='وشەی نهێنی (Admin Password)'
            className='w-full p-2 mb-4 rounded bg-background border border-border-strong'
          />
          <Button type='submit' disabled={busy} className='w-full'>چوونە ژوورەوە</Button>
        </form>
      </div>
    );
  }

  return (
    <div className='max-w-4xl mx-auto p-4 py-10'>
      <div className='flex items-center justify-between mb-8'>
        <h1 className='text-3xl font-bold'>داشبۆردی کلیلەکان (Supabase)</h1>
        <Link to='/' className='text-muted-foreground hover:text-foreground'>گەڕانەوە بۆ وێبسایت</Link>
      </div>
      
      <div className='mb-8 p-6 bg-surface-raised rounded-xl border border-border-strong'>
        <h2 className='text-xl font-bold mb-4'>دروستکردنی کلیلی نوێ</h2>
        <div className='flex items-center gap-4'>
          <input
            type='number'
            min={1}
            max={20}
            value={count}
            onChange={(e) => setCount(parseInt(e.target.value))}
            className='w-24 p-2 rounded bg-background border border-border-strong'
          />
          <Button onClick={generate} disabled={busy} className='gap-2'><KeyRound className='size-4'/> دروستکردن</Button>
        </div>
      </div>

      <div className='bg-surface-raised rounded-xl border border-border-strong overflow-hidden'>
        <table className='w-full text-right'>
          <thead className='bg-background/50 border-b border-border-strong'>
            <tr>
              <th className='p-4 font-semibold'>کلیل (Key)</th>
              <th className='p-4 font-semibold'>ڕێکەوتی دروستکردن</th>
              <th className='p-4 font-semibold'>دوایین بەکارهێنان</th>
              <th className='p-4 font-semibold'>دۆخ</th>
              <th className='p-4 font-semibold'>سڕینەوە</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-border-strong'>
            {keys.map((k) => (
              <tr key={k.key}>
                <td className='p-4 font-mono text-sm' dir='ltr'>{k.key}</td>
                <td className='p-4 text-sm text-muted-foreground'>{new Date(k.created_at).toLocaleString()}</td>
                <td className='p-4 text-sm text-muted-foreground'>{k.last_used_at ? new Date(k.last_used_at).toLocaleString() : 'هێشتا بەکارنەهاتووە'}</td>
                <td className='p-4'>
                  {k.is_active ? 
                    <span className='px-2 py-1 bg-green-500/20 text-green-500 rounded text-xs'>چالاکە</span> :
                    <span className='px-2 py-1 bg-red-500/20 text-red-500 rounded text-xs'>بلۆک کراوە</span>
                  }
                </td>
                <td className='p-4'>
                  {k.is_active && (
                    <Button variant='destructive' size='sm' onClick={() => revoke(k.key)} disabled={busy} className='h-8'><Trash2 className='size-4'/></Button>
                  )}
                </td>
              </tr>
            ))}
            {keys.length === 0 && (
              <tr><td colSpan={5} className='p-8 text-center text-muted-foreground'>هیچ کلیلێک بوونی نییە</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}


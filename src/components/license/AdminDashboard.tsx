import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { KeyRound, ShieldAlert, Trash2, LogOut } from 'lucide-react';
import { issueLicenses, getLicenses, revokeLicense } from '@/lib/license.functions';

type DbKey = { 
  key: string; 
  is_active: boolean; 
  created_at: string; 
  last_used_at: string | null;
  ip_address: string | null;
  user_agent: string | null;
};

export function AdminDashboard({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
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
        setError('وشەی نهێنی هەڵەیە یان کێشەی سکیوریتی هەیە.');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await issueLicenses({ data: { password, count, plan: 'pro', days: 365 } });
      if (res.ok) {
        const updated = await getLicenses({ data: { password } });
        if (updated.ok) setKeys(updated.keys || []);
      } else {
        setError(res.error || 'کێشەیەک هەیە لە دروستکردن');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(key: string) {
    if (!confirm('دڵنیایت؟ کلیلەکە بۆ هەمیشە بلۆک دەکرێت!')) return;
    setBusy(true);
    setError(null);
    try {
      const res = await revokeLicense({ data: { password, key } });
      if (res.ok) {
        const updated = await getLicenses({ data: { password } });
        if (updated.ok) setKeys(updated.keys || []);
      } else {
        setError(res.error || 'سڕینەوە شکستی هێنا');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-w-6xl max-h-[90vh] overflow-y-auto bg-background/95 backdrop-blur-xl border-border-strong'>
        <DialogHeader>
          <DialogTitle className='text-xl sm:text-2xl font-bold flex items-center gap-2'>
            <ShieldAlert className='size-6 text-primary'/> 
            داشبۆردی خاوەن (Owner)
          </DialogTitle>
        </DialogHeader>
        
        {!loggedIn ? (
          <form onSubmit={login} className='p-6 bg-surface-raised rounded-xl border border-border-strong mt-4'>
            <h2 className='text-lg font-bold mb-4'>چوونە ژوورەوەی نهێنی</h2>
            {error && <div className='mb-4 p-3 bg-red-500/10 border border-red-500/20 text-red-500 rounded text-sm'>{error}</div>}
            <input
              type='password'
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder='وشەی نهێنی (Admin Password)'
              className='w-full p-3 mb-4 rounded bg-background border border-border-strong focus:border-primary outline-none transition-colors'
            />
            <Button type='submit' disabled={busy} className='w-full'>چوونە ژوورەوە</Button>
          </form>
        ) : (
          <div className='mt-4'>
            <div className='flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 p-4 bg-surface-raised rounded-xl border border-border-strong gap-4'>
              <div className='flex items-end gap-4'>
                <div>
                  <h2 className='text-sm font-bold text-muted-foreground mb-2'>ژمارەی کلیل:</h2>
                  <input
                    type='number'
                    min={1}
                    max={20}
                    value={count}
                    onChange={(e) => setCount(parseInt(e.target.value) || 1)}
                    className='w-20 p-2 rounded bg-background border border-border-strong'
                  />
                </div>
                <Button onClick={generate} disabled={busy} className='gap-2 h-[42px]'><KeyRound className='size-4'/> دروستکردنی کلیل</Button>
              </div>
              <Button variant='ghost' onClick={() => { setLoggedIn(false); setPassword(''); }} className='text-muted-foreground hover:text-red-400'>
                <LogOut className='size-4 mr-2'/> دەرچوون
              </Button>
            </div>
            
            {error && <div className='mb-4 p-3 bg-red-500/10 border border-red-500/20 text-red-500 rounded text-sm'>{error}</div>}
            
            <div className='bg-surface-raised rounded-xl border border-border-strong overflow-hidden'>
              <div className='overflow-x-auto'>
                <table className='w-full text-right min-w-[700px]'>
                  <thead className='bg-background/50 border-b border-border-strong'>
                    <tr>
                      <th className='p-3 font-semibold'>کلیل (Key)</th>
                      <th className='p-3 font-semibold'>کاتی دروستکردن</th>
                      <th className='p-3 font-semibold'>IP ئایپی</th>
                      <th className='p-3 font-semibold'>ئامێر (Browser)</th>
                      <th className='p-3 font-semibold'>دۆخ</th>
                      <th className='p-3 font-semibold'>سڕینەوە</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-border-strong'>
                    {keys.map((k) => (
                      <tr key={k.key} className='hover:bg-background/40 transition-colors'>
                        <td className='p-3 font-mono text-sm' dir='ltr'>{k.key}</td>
                        <td className='p-3 text-xs text-muted-foreground'>{new Date(k.created_at).toLocaleString()}</td>
                        <td className='p-3 font-mono text-xs text-primary'>{k.ip_address || '-'}</td>
                        <td className='p-3 text-[10px] text-muted-foreground max-w-[200px] truncate' title={k.user_agent || ''}>{k.user_agent || '-'}</td>
                        <td className='p-3'>
                          {k.is_active ? 
                            <span className='px-2 py-1 bg-green-500/20 text-green-500 rounded text-[10px]'>چالاکە</span> :
                            <span className='px-2 py-1 bg-red-500/20 text-red-500 rounded text-[10px]'>بلۆک</span>
                          }
                        </td>
                        <td className='p-3'>
                          {k.is_active && (
                            <Button variant='destructive' size='sm' onClick={() => revoke(k.key)} disabled={busy} className='h-7 px-2'><Trash2 className='size-3'/></Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {keys.length === 0 && (
                      <tr><td colSpan={6} className='p-8 text-center text-muted-foreground'>هیچ کلیلێک بوونی نییە</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}


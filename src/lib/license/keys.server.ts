import { supabase } from '../supabase';

const ADMIN_PASSWORD = process.env.LICENSE_ADMIN_PASSWORD || '';

export const PLANS = ['trial', 'pro', 'studio'] as const;
export type Plan = (typeof PLANS)[number];

export type LicenseInfo = {
  key: string;
  plan: Plan;
  expiresAt: string | null;
  isValid: boolean;
};

function generateKeyString() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let key = '';
  for (let i = 0; i < 12; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return key.slice(0,4) + '-' + key.slice(4,8) + '-' + key.slice(8,12);
}

export function checkAdminPassword(password: string): boolean {
  if (!ADMIN_PASSWORD) return false;
  return password === ADMIN_PASSWORD;
}

export async function issueKey({ plan, days }: { plan: Plan; days: number }): Promise<string> {
  const key = generateKeyString();
  const { error } = await supabase.from('license_keys').insert({
    key,
    is_active: true,
  });
  if (error) throw new Error(error.message || 'Failed to create key');
  return key;
}

export async function verifyKey(key: string): Promise<LicenseInfo> {
  if (!key) return { key, plan: 'trial', expiresAt: null, isValid: false };
  
  const { data, error } = await supabase
    .from('license_keys')
    .select('*')
    .eq('key', key)
    .single();
    
  if (error || !data || !data.is_active) {
    return { key, plan: 'trial', expiresAt: null, isValid: false };
  }
  
  // Update last_used_at
  await supabase.from('license_keys').update({ last_used_at: new Date().toISOString() }).eq('key', key);
  
  return { key, plan: 'pro', expiresAt: null, isValid: true };
}

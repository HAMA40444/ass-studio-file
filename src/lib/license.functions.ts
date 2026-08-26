import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const verifySchema = z.object({ 
  key: z.string().min(1).max(64),
  ip: z.string().optional(),
  agent: z.string().optional()
});

const issueSchema = z.object({
  password: z.string().min(1).max(200),
  plan: z.enum(['trial', 'pro', 'studio']),
  days: z.number().int().min(0).max(3650),
  count: z.number().int().min(1).max(50),
});

const adminSchema = z.object({
  password: z.string().min(1).max(200),
});

const revokeSchema = z.object({
  password: z.string().min(1).max(200),
  key: z.string().min(1),
});

export const verifyLicense = createServerFn({ method: 'POST' })
  .validator((data: unknown) => verifySchema.parse(data))
  .handler(async ({ data }) => {
    const { verifyKey } = await import('./license/keys.server');
    return verifyKey(data.key, data.ip, data.agent);
  });

export const issueLicenses = createServerFn({ method: 'POST' })
  .validator((data: unknown) => issueSchema.parse(data))
  .handler(async ({ data }) => {
    const { issueKey, checkAdminPassword } = await import('./license/keys.server');
    if (!checkAdminPassword(data.password)) {
      return { ok: false as const, error: 'unauthorized' as const };
    }
    const keys = [];
    for (let i = 0; i < data.count; i += 1) {
      keys.push(await issueKey({ plan: data.plan, days: data.days }));
    }
    return { ok: true as const, keys };
  });

export const getLicenses = createServerFn({ method: 'POST' })
  .validator((data: unknown) => adminSchema.parse(data))
  .handler(async ({ data }) => {
    const { checkAdminPassword } = await import('./license/keys.server');
    const { supabase } = await import('./supabase');
    if (!checkAdminPassword(data.password)) {
      return { ok: false as const, error: 'unauthorized' as const };
    }
    const { data: keys, error } = await supabase.from('license_keys').select('*').order('created_at', { ascending: false });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, keys };
  });

export const revokeLicense = createServerFn({ method: 'POST' })
  .validator((data: unknown) => revokeSchema.parse(data))
  .handler(async ({ data }) => {
    const { checkAdminPassword } = await import('./license/keys.server');
    const { supabase } = await import('./supabase');
    if (!checkAdminPassword(data.password)) {
      return { ok: false as const, error: 'unauthorized' as const };
    }
    const { error } = await supabase.from('license_keys').update({ is_active: false }).eq('key', data.key);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });


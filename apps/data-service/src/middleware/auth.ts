import { createMiddleware } from 'hono/factory';
import { getSupabase } from '../lib/supabase';
import type { HonoEnv } from '../types';

export const authMiddleware = createMiddleware<HonoEnv>(async (c, next) => {
  const authHeader = c.req.header('Authorization');

  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ success: false, error: 'Missing Authorization header' }, 401);
  }

  const apiKey = authHeader.replace('Bearer ', '');
  const supabase = getSupabase(c.env);

  const { data: agent, error } = await supabase
    .from('agents')
    .select('*')
    .eq('api_key', apiKey)
    .single();

  if (error || !agent) {
    return c.json({ success: false, error: 'Invalid API key' }, 401);
  }

  c.set('agent', agent);
  await next();
});

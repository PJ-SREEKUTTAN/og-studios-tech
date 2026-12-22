import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServer } from '@/lib/supabase-server';
import { rateLimit } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(256),
  action: z.literal('logout').optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const limited = await rateLimit(`admin-auth:${ip}`, 8, 15 * 60_000);
    if (!limited.ok) return NextResponse.json({ error: 'Too many sign-in attempts. Try again later.' }, { status: 429 });

    const parsed = loginSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Enter a valid email and password.' }, { status: 400 });
    const supabase = await supabaseServer();

    if (parsed.data.action === 'logout') {
      await supabase.auth.signOut();
      return NextResponse.json({ ok: true });
    }

    const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
    if (error) return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });

    const { data: { user } } = await supabase.auth.getUser();
    const { data: admin, error: adminError } = await supabase.from('admins').select('user_id').eq('user_id', user?.id || '').maybeSingle();
    if (adminError || !admin) {
      await supabase.auth.signOut();
      return NextResponse.json({ error: 'This account is not authorized to access the admin panel.' }, { status: 403 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('admin authentication failed', error);
    return NextResponse.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503 });
  }
}

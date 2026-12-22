import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(req: NextRequest) {
  let response = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    if (req.nextUrl.pathname.startsWith('/admin') && !req.nextUrl.pathname.startsWith('/admin/login')) {
      return NextResponse.redirect(new URL('/admin/login?reason=setup', req.url));
    }
    return response;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(cookies) {
        cookies.forEach(({ name, value }) => req.cookies.set(name, value));
        response = NextResponse.next({ request: req });
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const protectedAdminRoute = req.nextUrl.pathname.startsWith('/admin') && !req.nextUrl.pathname.startsWith('/admin/login');

  if (protectedAdminRoute) {
    if (!user) return NextResponse.redirect(new URL('/admin/login', req.url));
    // Authentication alone is not admin authorization. Check the allow-list too.
    const { data: admin, error } = await supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (error || !admin) return NextResponse.redirect(new URL('/admin/login?reason=unauthorized', req.url));
  }

  return response;
}

export const config = { matcher: ['/admin/:path*'] };

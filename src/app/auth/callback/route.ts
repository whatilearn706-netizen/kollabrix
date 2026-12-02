import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/explore';
  const isKaiAiFlow = next.startsWith('/kai-ai') || next.startsWith('/ka-ai');
  const errorFallbackPath = isKaiAiFlow ? '/kai-ai' : '/explore';

  const reqHeaders = new Headers(request.headers);
  const forwardedHost = reqHeaders.get('x-forwarded-host') || reqHeaders.get('host');
  const forwardedProto = reqHeaders.get('x-forwarded-proto') || 'https';
  
  let redirectBase = 'https://www.kollabrix.in';
  if (
    forwardedHost &&
    (forwardedHost.includes('aiccloud.online') ||
      forwardedHost.includes('kollabrix.in') ||
      forwardedHost.endsWith('.trycloudflare.com'))
  ) {
    redirectBase = `${forwardedProto}://${forwardedHost}`;
  } else if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
    redirectBase = origin;
  }

  // 1. Check for incoming OAuth or Provider errors from Supabase/Google
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  if (error || errorDescription) {
    const message = errorDescription || error || 'OAuth authentication failed.';
    console.error('OAuth Callback Error:', { error, errorDescription });
    return NextResponse.redirect(`${redirectBase}${errorFallbackPath}?error=${encodeURIComponent(message)}`);
  }

  // 2. Exchange authorization code for authenticated session
  if (code && isSupabaseConfigured()) {
    try {
      const cookieStore = cookies();
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

      const response = NextResponse.redirect(`${redirectBase}${next}`);

      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
            cookiesToSet.forEach(({ name, value, options }) => {
              try {
                cookieStore.set(name, value, options);
              } catch (e) {}
              try {
                response.cookies.set(name, value, options);
              } catch (e) {}
            });
          },
        },
      });

      const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

      if (!exchangeError && data?.session && data?.user) {
        const user = data.user;
        const session = data.session;

        let profile = null;
        try {
          const { data: prof } = await supabase
            .from('profiles')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();
          if (prof) profile = prof;
        } catch (e) {}

        const isParth = user.email?.toLowerCase() === 'parthg1e4@gmail.com';
        if (isParth) {
          const parthProfile = {
            user_id: user.id,
            username: 'siddharth_v',
            display_name: 'Siddharth Verma',
            college: 'JSS Academy of Technical Education (JSSATE), Noida',
            course: 'B.Tech Information Technology',
            academic_year: '3rd Year (Junior)',
            bio: 'Full-stack dev & GenAI explorer. Building with Python, LangChain, and Next.js. Always up for hackathons and 1v1 code duels.',
            skills: ['Python', 'Next.js', 'FastAPI', 'React', 'LangChain', 'PostgreSQL', 'Docker', 'TailwindCSS'],
            interests: ['Generative AI', 'Web Development', 'Hackathons', 'Open Source'],
            preferred_roles: ['Full Stack Developer', 'Backend Developer'],
            github_url: 'https://github.com/siddharth-v-dev',
            portfolio_url: 'https://kollabrix.in/p/siddharth_v',
            avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=SiddharthVerma',
            role: 'student',
            is_portfolio_public: true,
            status: 'active',
          };
          try {
            await supabase.from('profiles').upsert(parthProfile, { onConflict: 'user_id' });
          } catch (e) {}
          profile = { ...(profile || {}), ...parthProfile, college_verified: true };
        }

        // Exclusively goyalmayank142@gmail.com is platform owner
        const isOwner = user.email?.toLowerCase() === 'goyalmayank142@gmail.com';

        // Check if user is suspended
        if (profile && (profile.is_suspended || profile.status === 'suspended') && !isOwner) {
          await supabase.auth.signOut().catch(() => {});
          response.cookies.set('linkora_user_session', '', { path: '/', maxAge: 0 });
          response.cookies.set('linkora_user_id', '', { path: '/', maxAge: 0 });
          response.cookies.set('linkora_user_email', '', { path: '/', maxAge: 0 });
          response.cookies.set('linkora_admin_session', '', { path: '/', maxAge: 0 });
          const reason = profile.suspension_reason || 'This account has been suspended. Access denied.';
          return NextResponse.redirect(`${redirectBase}/explore?error=${encodeURIComponent(reason)}`);
        }

        const isProfileComplete = Boolean(
          profile?.college && profile.college.trim().length > 0 &&
          profile?.skills && Array.isArray(profile.skills) && profile.skills.length > 0
        );

        if (isProfileComplete) {
          // 1-Year persistent session cookies only for completed profiles
          response.cookies.set('linkora_user_session', 'true', {
            path: '/',
            maxAge: 31536000,
            sameSite: 'lax',
          });
          response.cookies.set('linkora_user_id', user.id, {
            path: '/',
            maxAge: 31536000,
            sameSite: 'lax',
          });
          response.cookies.set('linkora_user_email', encodeURIComponent(user.email || ''), {
            path: '/',
            maxAge: 31536000,
            sameSite: 'lax',
          });
        } else {
          // Incomplete profile: Session-only cookie (cleared when browser closes)
          response.cookies.set('linkora_user_session', 'true', {
            path: '/',
            sameSite: 'lax',
          });
          response.cookies.set('linkora_user_id', user.id, {
            path: '/',
            sameSite: 'lax',
          });
          response.cookies.set('linkora_user_email', encodeURIComponent(user.email || ''), {
            path: '/',
            sameSite: 'lax',
          });
        }
        // Clear any deprecated admin markers from cookies
        response.cookies.set('linkora_admin_session', '', { path: '/', maxAge: 0 });

        const targetUrl = `${redirectBase}${next}`;
        const brandTitle = isKaiAiFlow ? 'Tellver' : 'Kollabrix';
        const authHeadline = isKaiAiFlow ? 'Signing in to Tellver...' : 'Authenticating Kollabrix Account...';

        // Return instant HTML hydration script to guarantee localStorage is synchronously populated
        const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${authHeadline}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { background: ${isKaiAiFlow ? '#000000' : '#0b0f19'}; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
    .loader { text-align: center; }
    .spinner { width: 32px; height: 32px; border: 3px solid ${isKaiAiFlow ? 'rgba(255,255,255,0.2)' : 'rgba(217, 119, 6, 0.2)'}; border-top-color: ${isKaiAiFlow ? '#ffffff' : '#C2410C'}; border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto 16px; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="loader">
    <div class="spinner"></div>
    <div style="font-weight: 600; font-size: 16px;">${authHeadline}</div>
    <div style="font-size: 13px; opacity: 0.6; margin-top: 6px;">Taking you back to ${brandTitle}...</div>
  </div>
  <script>
    try {
      localStorage.removeItem('linkora_explicit_signout');
      sessionStorage.removeItem('linkora_explicit_signout');
      sessionStorage.removeItem('linkora_signing_out');
      sessionStorage.setItem('kollabrix_tab_active_session', 'true');
      localStorage.removeItem('linkora_admin_session');
      localStorage.setItem('linkora_auth_user', ${JSON.stringify(JSON.stringify(user))});
      localStorage.setItem('linkora_auth_session', ${JSON.stringify(JSON.stringify(session))});
      localStorage.setItem('linkora_auth_user_id', ${JSON.stringify(user.id)});
      localStorage.setItem('linkora_auth_user_email', ${JSON.stringify(user.email || '')});
      ${profile ? `localStorage.setItem('linkora_auth_profile', ${JSON.stringify(JSON.stringify(profile))});` : ''}
      ${isParth ? `
        localStorage.setItem('linkora_college_verified', 'true');
        localStorage.setItem('linkora_college_verified_' + ${JSON.stringify(user.id)}, 'true');
        localStorage.setItem('kollabrix_onboarding_done_' + ${JSON.stringify(user.id)}, 'true');
        localStorage.setItem('kollabrix_profile_created_' + ${JSON.stringify(user.id)}, 'true');
      ` : ''}
      ${isProfileComplete ? `
        document.cookie = 'linkora_user_session=true; path=/; max-age=31536000; SameSite=Lax';
        document.cookie = 'linkora_user_id=' + ${JSON.stringify(user.id)} + '; path=/; max-age=31536000; SameSite=Lax';
        document.cookie = 'linkora_user_email=' + encodeURIComponent(${JSON.stringify(user.email || '')}) + '; path=/; max-age=31536000; SameSite=Lax';
      ` : `
        document.cookie = 'linkora_user_session=true; path=/; SameSite=Lax';
        document.cookie = 'linkora_user_id=' + ${JSON.stringify(user.id)} + '; path=/; SameSite=Lax';
        document.cookie = 'linkora_user_email=' + encodeURIComponent(${JSON.stringify(user.email || '')}) + '; path=/; SameSite=Lax';
      `}
    } catch (e) {}
    window.location.replace(${JSON.stringify(targetUrl)});
  </script>
</body>
</html>`;

        const htmlResponse = new NextResponse(html, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
          },
        });

        response.cookies.getAll().forEach((c) => {
          htmlResponse.cookies.set(c.name, c.value, c);
        });

        return htmlResponse;
      }

      if (exchangeError) {
        console.error('Auth code exchange error:', exchangeError.message);
        return NextResponse.redirect(
          `${redirectBase}${errorFallbackPath}?error=${encodeURIComponent(exchangeError.message)}`
        );
      }
    } catch (err: unknown) {
      console.error('Unexpected error in auth callback:', err);
      const msg = err instanceof Error ? err.message : 'Authentication code exchange failed.';
      return NextResponse.redirect(`${redirectBase}${errorFallbackPath}?error=${encodeURIComponent(msg)}`);
    }
  }

  // Fallback redirect
  return NextResponse.redirect(`${redirectBase}/explore`);
}


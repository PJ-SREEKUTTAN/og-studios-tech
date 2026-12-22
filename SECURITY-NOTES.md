# Security and deployment notes

- Admin access requires both Supabase authentication and membership in `public.admins`.
- Keep `SUPABASE_SERVICE_ROLE_KEY` server-only. Never expose it through a `NEXT_PUBLIC_` variable.
- Configure Upstash Redis REST URL and token before deploying. Production requests fail closed if shared rate limiting is not configured or unavailable.
- Apply `supabase/migrations/001_initial.sql` and `002_production_hardening.sql` in order.
- Restrict Supabase Auth redirect URLs to the production domain and required local development URL.
- Enable MFA for the administrator account in Supabase Auth where available.
- Use a verified sender domain for Resend. Do not use the example sender address in production.
- Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS origin.
- Review Supabase Storage bucket policies and test private attachment access using both admin and non-admin accounts.
- Configure database backups and periodically test restoration. Application code cannot guarantee a backup policy on the hosting/database provider.
- Run dependency audits and update dependencies on a regular schedule.

The security headers in `next.config.ts` are a baseline. Validate the final deployed site with the actual third-party scripts, analytics configuration and hosting setup before treating the deployment as security-certified.

// Server-only service role key resolved strictly from environment variables.
export const DEFAULT_SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || '';

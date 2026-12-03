export function isDemoMode() {
  return process.env.NEXT_PUBLIC_DASHBOARD_PREVIEW === "1" || !(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

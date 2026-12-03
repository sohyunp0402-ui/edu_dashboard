import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: "관리자" | "담당자";
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("users")
    .select("id, name, email, role")
    .eq("id", user.id)
    .single();

  if (!profile) return null;

  return profile as CurrentUser;
}

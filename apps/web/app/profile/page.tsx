import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** A stable menu link to the signed-in gardener's own public profile. */
export default async function OwnProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth?redirectTo=%2Fprofile");
  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("user_id", user.id)
    .maybeSingle();
  redirect(profile?.username ? `/u/${profile.username}` : "/settings");
}

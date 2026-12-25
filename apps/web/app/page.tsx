import { Dashboard } from "@/components/workspace/dashboard";
import { PlantNow } from "@/components/plant-now";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { loadWorkspace } from "@/lib/workspace/load";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const data = await loadWorkspace();
  let userId: string | null = null;
  if (data.mode === "live" && isSupabaseConfigured()) {
    const supabase = await createClient();
    userId = (await supabase.auth.getUser()).data.user?.id ?? null;
  }
  return (
    <>
      {userId && <PlantNow userId={userId} />}
      <Dashboard data={data} />
    </>
  );
}

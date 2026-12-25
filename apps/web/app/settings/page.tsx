import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeading } from "@/components/workspace/primitives";
import { SettingsForm } from "./settings-form";
import { DeleteAccount } from "./delete-account";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, hardiness_zone, last_frost_date, username, avatar_url, bio")
    .eq("user_id", user.id)
    .single();

  // If somehow there's no profile (e.g. created before the migration),
  // send them through the callback flow isn't possible here — just use a fallback.
  const safeProfile = {
    display_name: profile?.display_name ?? user.email?.split("@")[0] ?? "",
    hardiness_zone: profile?.hardiness_zone ?? null,
    last_frost_date: profile?.last_frost_date ?? null,
    username: profile?.username ?? null,
    avatar_url: profile?.avatar_url ?? null,
    bio: profile?.bio ?? null,
  };

  return (
    <main className="page-wrap narrow-page">
      <PageHeading
        eyebrow="MAKE YOURSELF AT HOME"
        title="Settings"
        description="Your profile, your growing zone and your account."
      />
      <SettingsForm profile={safeProfile} />

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Signed in as {user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={signOut}>
            <Button type="submit" variant="destructive">
              Sign out
            </Button>
          </form>
        </CardContent>
      </Card>

      <DeleteAccount />
    </main>
  );
}

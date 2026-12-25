import {
  EmptyState,
  PageHeading,
  Pagination,
} from "@/components/workspace/primitives";
import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { redirect } from "next/navigation";
import { containsAny } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/post-card";
import { followUser, unfollowUser } from "./actions";

export const metadata: Metadata = {
  title: "Explore",
  description: "Discover public gardens and gardeners from the community.",
};

const PAGE_SIZE = 20;

type GardenRow = {
  id: string;
  name: string;
  created_at: string;
  user_id: string;
  profiles: { display_name: string; username: string | null } | null;
  beds: { count: number }[];
};

type ProfileRow = {
  user_id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
};

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q, page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const search = q?.trim();
  const escaped = search?.replace(/[\\%_]/g, "\\$&");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth?redirectTo=%2Fexplore");

  let gardenQuery = supabase
    .from("gardens")
    .select(
      "id, name, created_at, user_id, profiles(display_name, username), beds(count)",
      { count: "exact" },
    )
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (escaped) {
    gardenQuery = gardenQuery.ilike("name", `%${escaped}%`);
  }

  const [{ data: gardens, count }, { data: follows }, { data: people }] =
    await Promise.all([
      gardenQuery,
      supabase.from("follows").select("followee_id").eq("follower_id", user.id),
      // Gardener search only kicks in with a query.
      escaped
        ? supabase
            .from("profiles")
            .select("user_id, username, display_name, avatar_url, bio")
            .or(containsAny(["username", "display_name"], search!))
            .neq("user_id", user.id)
            .limit(10)
        : Promise.resolve({ data: null }),
    ]);

  const followingSet = new Set((follows ?? []).map((f) => f.followee_id));
  const gardenList = (gardens as unknown as GardenRow[]) ?? [];
  const peopleList = (people as ProfileRow[] | null) ?? [];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const pageHref = (p: number) =>
    `/explore?${new URLSearchParams({ ...(search ? { q: search } : {}), page: String(p) })}`;

  return (
    <main className="page-wrap">
      <PageHeading
        eyebrow="INSPIRATION GROWS HERE"
        title="Good things grow together."
        description="Step into someone else’s growing world. Find gardens and gardeners to follow."
      />

      <form action="/explore" role="search" className="library-toolbar">
        <label className="search-field library-search">
          <Search size={18} />
          <input
            type="search"
            name="q"
            defaultValue={search ?? ""}
            placeholder="Search gardens and gardeners…"
            aria-label="Search gardens and gardeners"
          />
        </label>
      </form>

      {peopleList.length > 0 && (
        <section className="mb-8">
          <h2 className="section-title">Gardeners</h2>
          <ul className="space-y-2">
            {peopleList.map((person) => {
              const isFollowing = followingSet.has(person.user_id);
              return (
                <li
                  key={person.user_id}
                  className="paper-card flex items-center gap-3 px-4 py-3"
                >
                  <Avatar
                    url={person.avatar_url}
                    name={person.display_name}
                    size={36}
                  />
                  <div className="flex-1 min-w-0 text-sm">
                    {person.username ? (
                      <Link
                        href={`/u/${person.username}`}
                        className="font-medium hover:underline underline-offset-4"
                      >
                        {person.display_name}
                      </Link>
                    ) : (
                      <span className="font-medium">{person.display_name}</span>
                    )}
                    {person.username && (
                      <span className="text-muted-foreground ml-2">
                        @{person.username}
                      </span>
                    )}
                    {person.bio && (
                      <p className="text-xs text-muted-foreground truncate">
                        {person.bio}
                      </p>
                    )}
                  </div>
                  <form action={isFollowing ? unfollowUser : followUser}>
                    <input
                      type="hidden"
                      name="followeeId"
                      value={person.user_id}
                    />
                    <input type="hidden" name="path" value="/explore" />
                    <Button
                      type="submit"
                      variant={isFollowing ? "outline" : "default"}
                      size="sm"
                    >
                      {isFollowing ? "Unfollow" : "Follow"}
                    </Button>
                  </form>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {gardenList.length === 0 ? (
        <EmptyState
          {...(search
            ? {
                title: "No public gardens by that name.",
                description: `Nothing matches “${search}”. Try a shorter search.`,
                href: "/explore",
                action: "See every public garden",
              }
            : {
                title: "The first public garden could be yours.",
                description:
                  "Gardens are private unless their owner makes them public.",
                href: "/gardens",
                action: "My gardens",
              })}
        />
      ) : (
        <>
          {peopleList.length > 0 && <h2 className="section-title">Gardens</h2>}
          <ul className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {gardenList.map((garden) => {
              const bedCount = garden.beds?.[0]?.count ?? 0;
              const owner = garden.profiles;
              const isOwn = garden.user_id === user.id;
              const isFollowing = followingSet.has(garden.user_id);

              return (
                <li key={garden.id}>
                  <Card>
                    <CardHeader>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <CardTitle>
                            <Link
                              href={`/explore/${garden.id}`}
                              className="hover:underline"
                            >
                              {garden.name}
                            </Link>
                          </CardTitle>
                          <CardDescription className="mt-1">
                            by{" "}
                            {owner?.username ? (
                              <Link
                                href={`/u/${owner.username}`}
                                className="hover:underline underline-offset-4"
                              >
                                @{owner.username}
                              </Link>
                            ) : (
                              <>@{owner?.display_name ?? "Unknown"}</>
                            )}{" "}
                            · {bedCount === 1 ? "1 bed" : `${bedCount} beds`}
                          </CardDescription>
                        </div>
                        {!isOwn && (
                          <form
                            action={isFollowing ? unfollowUser : followUser}
                          >
                            <input
                              type="hidden"
                              name="followeeId"
                              value={garden.user_id}
                            />
                            <input type="hidden" name="path" value="/explore" />
                            <Button
                              type="submit"
                              variant={isFollowing ? "outline" : "default"}
                              size="sm"
                            >
                              {isFollowing ? "Unfollow" : "Follow"}
                            </Button>
                          </form>
                        )}
                      </div>
                    </CardHeader>
                  </Card>
                </li>
              );
            })}
          </ul>
          {totalPages > 1 && (
            <Pagination page={page} totalPages={totalPages} href={pageHref} />
          )}
        </>
      )}
    </main>
  );
}

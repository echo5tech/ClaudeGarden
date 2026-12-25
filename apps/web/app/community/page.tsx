import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EmptyState, PageHeading } from '@/components/workspace/primitives';
import { createClient } from '@/lib/supabase/server';
import { PostCard } from '@/components/post-card';
import { PostComposer } from '@/components/post-composer';
import { POST_SELECT, decoratePosts } from '@/lib/posts';

export const metadata: Metadata = {
  title: 'Community',
  description: 'Posts from the gardeners you follow and from public gardens.',
};

const FEED_PAGE_SIZE = 20;

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth?redirectTo=%2Fcommunity');
  }

  const { before } = await searchParams;

  // The feed: everything the posts RLS lets this user see — their own posts,
  // followed gardeners, and posts attached to public gardens (discovery).
  let query = supabase
    .from('posts')
    .select(POST_SELECT)
    .order('created_at', { ascending: false })
    .limit(FEED_PAGE_SIZE + 1);
  if (before) {
    query = query.lt('created_at', before);
  }
  const { data: rows } = await query;

  const page = (rows ?? []).slice(0, FEED_PAGE_SIZE);
  const hasMore = (rows ?? []).length > FEED_PAGE_SIZE;
  const posts = await decoratePosts(supabase, page, user.id);
  const oldest = posts[posts.length - 1]?.created_at;

  return (
    <main className="page-wrap narrow-page">
      <PageHeading
        eyebrow="GROWING SIDE BY SIDE"
        title="Stories from the garden."
        description="What the gardeners you follow are growing, and news from public gardens."
      />

      <PostComposer placeholder="What's growing in your garden?" />

      {posts.length === 0 ? (
        <EmptyState
          title="Your feed is ready to grow."
          description="Follow a few gardeners to fill it up, or share your first post above."
          href="/explore"
          action="Explore public gardens"
        />
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} path="/community" />
          ))}
          {hasMore && oldest && (
            <div className="pt-2 text-center">
              <Link
                href={`/community?before=${encodeURIComponent(oldest)}`}
                className="text-link"
              >
                Older posts →
              </Link>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

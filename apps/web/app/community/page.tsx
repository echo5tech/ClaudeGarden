import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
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
    <main className="min-h-screen px-4 sm:px-8 py-10 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold tracking-tight mb-6">Community</h1>

      <PostComposer placeholder="What's growing in your garden?" />

      {posts.length === 0 ? (
        <div className="border rounded-lg p-8 text-center text-sm text-zinc-500">
          <p className="mb-2">Your feed is empty.</p>
          <p>
            <Link href="/explore" className="underline underline-offset-4 hover:no-underline">
              Explore public gardens
            </Link>{' '}
            and follow gardeners to fill it up — or write your first post above.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} path="/community" />
          ))}
          {hasMore && oldest && (
            <div className="pt-2 text-center">
              <Link
                href={`/community?before=${encodeURIComponent(oldest)}`}
                className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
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

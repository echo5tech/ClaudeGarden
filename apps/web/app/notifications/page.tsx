import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EmptyState, PageHeading } from '@/components/workspace/primitives';
import { createClient } from '@/lib/supabase/server';
import { Avatar } from '@/components/post-card';
import { markAllNotificationsRead } from '@/app/social/actions';
import { timeAgo } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Notifications',
  description: 'Follows, likes, and comments on your gardening posts.',
};

type NotificationRow = {
  id: string;
  type: 'follow' | 'like' | 'comment';
  post_id: string | null;
  read_at: string | null;
  created_at: string;
  actor: {
    username: string | null;
    display_name: string;
    avatar_url: string | null;
  } | null;
};

const VERB: Record<NotificationRow['type'], string> = {
  follow: 'started following you',
  like: 'liked your post',
  comment: 'commented on your post',
};

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/auth?redirectTo=%2Fnotifications');

  const { data } = await supabase
    .from('notifications')
    .select(
      'id, type, post_id, read_at, created_at, actor:profiles!notifications_actor_id_fkey(username, display_name, avatar_url)',
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50);

  const notifications = (data ?? []) as unknown as NotificationRow[];
  const hasUnread = notifications.some((n) => !n.read_at);

  return (
    <main className="page-wrap narrow-page">
      <PageHeading
        eyebrow="NEWS FROM THE GARDEN"
        title="Notifications"
        description="New followers, likes and comments on your posts."
      >
        {hasUnread && (
          <form action={markAllNotificationsRead}>
            <button type="submit" className="button-secondary">
              Mark all read
            </button>
          </form>
        )}
      </PageHeading>

      {notifications.length === 0 ? (
        <EmptyState
          title="All quiet for now."
          description="When gardeners follow you or react to your posts, it shows up here."
          href="/community"
          action="Visit the community"
        />
      ) : (
        <ul className="space-y-2">
          {notifications.map((n) => {
            const name = n.actor?.display_name ?? 'Someone';
            const body = (
              <span className="flex items-center gap-3">
                <Avatar url={n.actor?.avatar_url ?? null} name={name} size={32} />
                <span className="flex-1 min-w-0 text-sm">
                  <span className="font-medium">{name}</span> {VERB[n.type]}
                  <span className="block text-xs text-muted-foreground mt-0.5">
                    {timeAgo(n.created_at)}
                  </span>
                </span>
                {!n.read_at && (
                  <span
                    aria-label="Unread"
                    className="w-2 h-2 rounded-full bg-primary shrink-0"
                  />
                )}
              </span>
            );
            const href = n.post_id
              ? `/posts/${n.post_id}`
              : n.actor?.username
                ? `/u/${n.actor.username}`
                : null;
            return (
              <li key={n.id}>
                {href ? (
                  <Link
                    href={href}
                    className={`paper-card block px-4 py-3 hover:bg-accent transition-colors ${
                      n.read_at ? '' : 'border-primary/40'
                    }`}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="paper-card px-4 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

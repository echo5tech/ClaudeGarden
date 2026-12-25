import Link from 'next/link';
import { Bell } from 'lucide-react';

export function UnreadBadge({ count }: { count: number | null }) {
  if (!count) return null;
  return (
    <span aria-hidden className="unread-badge">
      {count > 9 ? '9+' : count}
    </span>
  );
}

/** Top-bar shortcut to notifications; renders nothing when signed out. */
export function NotificationsBell({ unread }: { unread: number | null }) {
  if (unread === null) return null;
  return (
    <Link
      href="/notifications"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      className="topbar-bell"
    >
      <Bell size={18} strokeWidth={1.7} aria-hidden />
      <UnreadBadge count={unread} />
    </Link>
  );
}

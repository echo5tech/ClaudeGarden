'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';

/** Unread notifications for the signed-in gardener; null when signed out. */
export function useUnreadNotifications(enabled = true) {
  const pathname = usePathname();
  const [unread, setUnread] = useState<number | null>(null);
  const active = enabled && isSupabaseConfigured();

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const supabase = createClient();

    async function refresh() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        if (!cancelled) setUnread(null);
        return;
      }
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .is('read_at', null);
      if (!cancelled) setUnread(count ?? 0);
    }

    // The badge is decoration: a failed check must not surface as an error.
    const check = () => void refresh().catch(() => {});
    check();
    // Re-check when the tab regains focus — cheap and keeps the badge honest
    // without a realtime subscription.
    window.addEventListener('focus', check);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', check);
    };
    // Refetch on navigation so acting on a notification clears the badge.
  }, [pathname, active]);

  return active ? unread : null;
}

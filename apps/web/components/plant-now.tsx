import Link from 'next/link';
import { recommendPlantings, type RecommendablePlant } from '@garden/shared';
import { createClient } from '@/lib/supabase/server';
import { SectionHeading } from '@/components/workspace/primitives';

const ACTION_LABEL = {
  'sow-indoors': 'Start indoors',
  'direct-sow': 'Direct sow',
} as const;

function timing(daysUntil: number): string {
  if (daysUntil <= 0) return 'window open now';
  if (daysUntil === 1) return 'starting tomorrow';
  return `in ${daysUntil} days`;
}

/**
 * "What should I plant now?" — plants whose sowing window (derived from the
 * user's zone + frost date) overlaps today. Renders nothing when the profile
 * has no frost data or nothing is in season.
 */
export async function PlantNow({ userId }: { userId: string }) {
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from('profiles')
    .select('hardiness_zone, last_frost_date')
    .eq('user_id', userId)
    .maybeSingle();

  if (!profile?.hardiness_zone) {
    return (
      <div className="paper-card mb-6 px-5 py-4 text-sm flex items-center justify-between gap-4">
        <p>
          <span className="font-medium">Set your hardiness zone</span> to see what to
          plant right now and get reminders on your local frost schedule.
        </p>
        <Link
          href="/settings"
          className="button-secondary shrink-0"
        >
          Set zone
        </Link>
      </div>
    );
  }
  if (!profile.last_frost_date) return null;

  const { data: plants } = await supabase
    .from('plants')
    .select(
      'id, common_name, zones, sow_weeks_before_frost, direct_sow_weeks_after_frost, days_to_harvest',
    )
    .or('sow_weeks_before_frost.not.is.null,direct_sow_weeks_after_frost.not.is.null')
    .limit(500);

  const recommendations = recommendPlantings(
    (plants ?? []) as RecommendablePlant[],
    profile.hardiness_zone,
    new Date(profile.last_frost_date),
    new Date(),
  ).slice(0, 6);

  if (recommendations.length === 0) return null;

  return (
    <section className="paper-card mb-6 px-5 py-4">
      <SectionHeading
        title={`Plant now in zone ${profile.hardiness_zone}`}
        href="/calendar"
        action="Full calendar"
      />
      <ul className="grid gap-2 sm:grid-cols-2">
        {recommendations.map((rec) => (
          <li key={`${rec.plant.id}-${rec.action}`}>
            <Link
              href={`/plants/${rec.plant.id}`}
              className="flex items-center justify-between gap-3 border rounded-lg px-3 py-2 text-sm hover:bg-accent transition-colors"
            >
              <span className="font-medium truncate">{rec.plant.common_name}</span>
              <span className="text-xs text-muted-foreground shrink-0">
                {ACTION_LABEL[rec.action]} · {timing(rec.daysUntil)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

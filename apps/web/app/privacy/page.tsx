import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeading } from '@/components/workspace/primitives';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How WeGarden collects, uses, and protects your data.',
};

export default function PrivacyPage() {
  return (
    <main className="page-wrap narrow-page">
      <PageHeading
        eyebrow="YOUR DATA, YOUR GARDEN"
        title="Privacy Policy"
        description="Last updated: December 2026"
      />

      <section className="paper-card legal-copy">
        <h2>What we collect</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Account data</strong>: email address, display name, username, and an
            optional avatar and bio.
          </li>
          <li>
            <strong>Gardening data</strong>: your USDA hardiness zone, frost dates,
            timezone, garden layouts, plantings, tasks, and progress photos.
          </li>
          <li>
            <strong>Social data</strong>: posts, comments, likes, follows, and blocks.
          </li>
          <li>
            <strong>Device data</strong>: a push-notification token when you enable
            reminders on your phone, and crash/error reports if diagnostics are enabled.
          </li>
        </ul>

        <h2>How we use it</h2>
        <p>
          To run the product: generating planting reminders on your local schedule, showing
          your gardens to the audiences you choose, powering the AI botanist with your zone
          and plant list, and sending the notifications you opt into. We do not sell your
          data or use it for advertising.
        </p>

        <h2>Who can see what</h2>
        <p>
          Public gardens and posts attached to them are visible to signed-in users.
          Private gardens are visible only to you, though posts you share about them
          still reach your followers. Your zip code, if provided, is never visible to other
          users. Blocking someone hides your posts and comments from each other in both
          directions; a public garden stays visible until you make it private.
        </p>

        <h2>Where it lives</h2>
        <p>
          Data is stored with Supabase (Postgres + object storage). The AI botanist sends
          your message, hardiness zone, and plant list to Anthropic&apos;s API to generate
          a response; conversations are stored in your account.
        </p>

        <h2>Your rights</h2>
        <p>
          You can edit your profile at any time, and delete your account from Settings —
          deletion permanently removes all your data (profile, gardens, posts, photos,
          messages) immediately. For a copy of your data or any privacy question, contact
          us via the project repository.
        </p>

        <h2>Children</h2>
        <p>WeGarden is not directed at children under 13, and we do not knowingly collect their data.</p>

        <p className="pt-4">
          See also our{' '}
          <Link href="/terms" className="underline underline-offset-4 hover:no-underline">
            Terms of Service
          </Link>
          .
        </p>
      </section>
    </main>
  );
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeading } from '@/components/workspace/primitives'
import { GardenForm } from './garden-form'

export const metadata: Metadata = {
  title: 'New Garden',
  description: 'Create a new garden to plan your beds.',
}

export default function NewGardenPage() {
  return (
    <main className="page-wrap narrow-page">
      <Link href="/gardens" className="text-link mb-6">
        ← My gardens
      </Link>
      <PageHeading
        eyebrow="MAKE A LITTLE SPACE"
        title="New garden"
        description="Name your patch and choose who can see it."
      />
      <div className="paper-card p-6">
        <GardenForm />
      </div>
    </main>
  )
}

import { BackButton } from '@/components/BackButton'
import { AuthBackground } from '@/components/backgrounds/AuthBackground'
import { InfoNotice } from '@/pages/LegalPages/InfoNotice'
import { ChecklistSection } from './ChecklistSection'
import { QuickTestSection } from './QuickTestSection'
import { TeamTestSection } from './TeamTestSection'

export function RoadmapPage() {
  return (
    <div className="tablet:gap-4 tablet:px-6 tablet:pt-8 tablet:pb-16 mx-auto flex w-full max-w-4xl flex-col gap-2 px-4 pt-4 pb-12">
      <AuthBackground />
      <BackButton />

      <article className="bg-surface border-ink tablet:p-12 flex flex-col gap-8 rounded-md border px-5 py-6">
        <div className="flex flex-col gap-3">
          <h1>未來規劃</h1>
          <p className="text-ink-muted tablet:text-[20px] text-[18px] leading-[1.6]">
            未來想做的三件事：幫你寫測試清單、讓多人共同找 bug，以及快速測試。
          </p>
        </div>

        <ChecklistSection />
        <TeamTestSection />
        <QuickTestSection />

        <InfoNotice>
          這些功能還在規劃中，實際做法和上線時間都可能調整。
        </InfoNotice>
      </article>
    </div>
  )
}

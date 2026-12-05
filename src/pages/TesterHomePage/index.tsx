import { useState } from 'react'
import { useLocation } from 'react-router'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AppliedProjects } from './AppliedProjects'
import { InvitedProjects } from './InvitedProjects'
import { JoinedProjects } from './JoinedProjects'
import { MyDevices } from './MyDevices'
import { MyDevicesMobile } from './MyDevicesMobile'

export function TesterHomePage() {
  const { state } = useLocation()
  const [tab, setTab] = useState(state?.tab ?? 'joined')

  return (
    <div className="max-w-page desktop:min-h-128 desktop:flex-1 desktop:flex-row tablet:px-6 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-6 px-4 pt-6 pb-12">
      <MyDevicesMobile />

      <Tabs
        value={tab}
        onValueChange={setTab}
        className="desktop:grow-2 desktop:basis-160 flex min-w-0 flex-col"
      >
        <TabsList className="relative z-1 -mb-px flex gap-1">
          <TabsTrigger
            value="joined"
            className="text-ink-subtle data-active:border-ink data-active:bg-surface data-active:text-ink desktop:px-6 desktop:text-[20px] flex h-12 items-center gap-2 rounded-t-md border border-b-0 border-transparent px-4 text-[18px] font-medium transition-colors duration-150 ease-out data-active:font-bold"
          >
            {/* Mobile: the three tabs only fit without 的專案 */}
            <span>
              參與<span className="max-tablet:hidden">的專案</span>
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="applied"
            className="text-ink-subtle data-active:border-ink data-active:bg-surface data-active:text-ink desktop:px-6 desktop:text-[20px] flex h-12 items-center gap-2 rounded-t-md border border-b-0 border-transparent px-4 text-[18px] font-medium transition-colors duration-150 ease-out data-active:font-bold"
          >
            <span>
              申請<span className="max-tablet:hidden">的專案</span>
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="invited"
            className="text-ink-subtle data-active:border-ink data-active:bg-surface data-active:text-ink desktop:px-6 desktop:text-[20px] flex h-12 items-center gap-2 rounded-t-md border border-b-0 border-transparent px-4 text-[18px] font-medium transition-colors duration-150 ease-out data-active:font-bold"
          >
            <span>
              受邀<span className="max-tablet:hidden">的專案</span>
            </span>
          </TabsTrigger>
        </TabsList>

        <div
          className={`bg-surface border-ink flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border ${tab === 'joined' ? 'rounded-tl-none' : ''}`}
        >
          {/* Mobile: the joined list stops at 420px and scrolls.
              Desktop: contain-size stops the list from making the page taller, so the page
              fills the space between header and footer and the list scrolls inside it.
              -mb-px on both panels: the scroll area runs 1px past the card, so the last grey line is
              cut off when it would sit right on the card's bottom border */}
          <TabsContent
            value="joined"
            className="desktop:max-h-none desktop:contain-size -mb-px max-h-105 min-h-0 flex-1 overflow-y-auto"
          >
            <JoinedProjects />
          </TabsContent>
          <TabsContent
            value="applied"
            className="desktop:contain-size -mb-px min-h-0 flex-1 overflow-y-auto"
          >
            <AppliedProjects />
          </TabsContent>
          <TabsContent
            value="invited"
            className="desktop:contain-size -mb-px min-h-0 flex-1 overflow-y-auto"
          >
            <InvitedProjects />
          </TabsContent>
        </div>
      </Tabs>

      <MyDevices />
    </div>
  )
}

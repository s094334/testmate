import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useProfile } from '@/api/profile'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BasicInfo } from './BasicInfo'
import { Devices } from './Devices'
import { Experience } from './Experience'
import { Interests } from './Interests'

export function TesterProfilePage() {
  const [params] = useSearchParams()
  const [tab, setTab] = useState(
    ['basic', 'experience', 'devices', 'interests'].find(
      (value) => value === params.get('tab')
    ) ?? 'basic'
  )
  const { data: profile, isPending } = useProfile()

  if (!profile) {
    return (
      <div className="max-w-page tablet:px-6 desktop:gap-8 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-6 px-4 pt-6 pb-12">
        {isPending ? (
          <div className="flex flex-col">
            <Skeleton className="h-12 w-32 rounded-b-none" />
            <div className="bg-surface border-ink desktop:gap-6 desktop:p-8 flex flex-col gap-5 rounded-md rounded-tl-none border px-4 py-5">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        ) : (
          <div className="bg-surface border-ink rounded-md border">
            <p className="text-ink-muted tablet:px-6 tablet:py-8 px-4 py-6">
              檔案載入失敗，請重新整理再試一次。
            </p>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="max-w-page tablet:px-6 desktop:gap-8 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-6 px-4 pt-6 pb-12">
      <Tabs value={tab} onValueChange={setTab} className="flex flex-col">
        <TabsList className="desktop:gap-1 relative z-1 -mb-px flex gap-0.5">
          <TabsTrigger
            value="basic"
            className="text-ink-subtle data-active:border-ink data-active:bg-surface data-active:text-ink desktop:px-6 desktop:text-[20px] flex h-12 items-center gap-2 rounded-t-md border border-b-0 border-transparent px-3 text-[17px] font-medium whitespace-nowrap transition-colors duration-150 ease-out data-active:font-bold"
          >
            基本資料
          </TabsTrigger>
          <TabsTrigger
            value="experience"
            className="text-ink-subtle data-active:border-ink data-active:bg-surface data-active:text-ink desktop:px-6 desktop:text-[20px] flex h-12 items-center gap-2 rounded-t-md border border-b-0 border-transparent px-3 text-[17px] font-medium whitespace-nowrap transition-colors duration-150 ease-out data-active:font-bold"
          >
            經歷
          </TabsTrigger>
          <TabsTrigger
            value="devices"
            className="text-ink-subtle data-active:border-ink data-active:bg-surface data-active:text-ink desktop:px-6 desktop:text-[20px] flex h-12 items-center gap-2 rounded-t-md border border-b-0 border-transparent px-3 text-[17px] font-medium whitespace-nowrap transition-colors duration-150 ease-out data-active:font-bold"
          >
            裝置
          </TabsTrigger>
          <TabsTrigger
            value="interests"
            className="text-ink-subtle data-active:border-ink data-active:bg-surface data-active:text-ink desktop:px-6 desktop:text-[20px] flex h-12 items-center gap-2 rounded-t-md border border-b-0 border-transparent px-3 text-[17px] font-medium whitespace-nowrap transition-colors duration-150 ease-out data-active:font-bold"
          >
            興趣
          </TabsTrigger>
        </TabsList>

        <div
          className={`bg-surface border-ink rounded-md border ${tab === 'basic' ? 'rounded-tl-none' : ''}`}
        >
          {/* keepMounted: what was typed stays when switching to another tab and back */}
          <TabsContent value="basic" keepMounted>
            <BasicInfo profile={profile} />
          </TabsContent>
          <TabsContent value="experience" keepMounted>
            <Experience profile={profile} />
          </TabsContent>
          <TabsContent value="devices" keepMounted>
            <Devices profile={profile} />
          </TabsContent>
          <TabsContent value="interests" keepMounted>
            <Interests profile={profile} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}

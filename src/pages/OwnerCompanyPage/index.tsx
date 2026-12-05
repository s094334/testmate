import { useCompany } from '@/api/company'
import { useTags } from '@/api/tags'
import { Skeleton } from '@/components/ui/skeleton'
import { CompanyForm } from './CompanyForm'

export function OwnerCompanyPage() {
  const company = useCompany()
  // The form fills in 公司產業 only once, so its options have to be there first
  const industryTags = useTags('industry')

  if (!company.data || !industryTags.data) {
    return (
      <div className="max-w-page tablet:px-6 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col px-4 pt-6 pb-12">
        {company.isError || industryTags.isError ? (
          <div className="bg-surface border-ink mx-auto w-full max-w-200 rounded-md border">
            <p className="text-ink-muted tablet:px-6 tablet:py-8 px-4 py-6">
              公司資料載入失敗，請重新整理再試一次。
            </p>
          </div>
        ) : (
          <div className="desktop:gap-6 mx-auto flex w-full max-w-200 flex-col gap-5">
            <Skeleton className="h-9 w-40" />
            <div className="bg-surface border-ink desktop:px-8 desktop:py-7 flex flex-col gap-5 rounded-md border px-4 py-5">
              <Skeleton className="h-7 w-24" />
              <div className="desktop:grid-cols-2 grid gap-x-4 gap-y-5">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <CompanyForm
      company={company.data}
      industryTags={industryTags.data.items}
    />
  )
}

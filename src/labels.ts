import type { ProjectStatus } from '@/types/project'

export const statusLabels: Record<ProjectStatus, string> = {
  PENDING_NDA: '待簽署保密協議',
  PENDING_PAYMENT: '待付款',
  FUNDED: '代管中',
  TESTING: '測試中',
  SUBMITTED: '待驗收',
  DISPUTED: '爭議處理中',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  REFUNDED: '已取消',
}

// The same words as the options in both 爭議處理 dialogs
export const disputeChoiceLabels = {
  continue: '繼續進行',
  complete: '已完成',
  terminate: '結束專案',
} as const

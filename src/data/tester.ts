// Mock data for the logged-in tester. Replace with API data later.

import type { Payout } from '@/types/project'

export const tester = {
  name: '哇哩勒',
  // The login account: shown read-only on the profile page
  email: 'walile.test@gmail.com',
  city: '臺北市',
  phone: '0912-345-678',
  languages: ['中文', '英文', '日文'],
  // Subset of languages
  nativeLanguages: ['中文'],
  interests: [
    '手機遊戲',
    'Netflix',
    '巴哈姆特動畫瘋',
    'Spotify',
    '咖啡／茶飲',
    '科技 3C',
  ],
  experience: {
    hasExperience: 'yes' as 'yes' | 'no',
    jobs: [{ years: '1–2 年', company: '好買股份有限公司' }],
  },
  // Payout bank account. null = not set yet
  payout: {
    bankCode: '822',
    branchCode: '0012',
    accountNumber: '123456781234',
    holderName: '哇哩勒',
  } as Payout | null,
}

export const invitedProjects = [
  {
    id: 'i1',
    name: '外送 App 訂單追蹤功能測試',
    owner: '快送科技',
    rating: 4.6,
    reviews: 12,
    category: '生活服務',
    pay: 'NT$ 1,600',
    replyBy: '2026/12/08',
    startDate: '2026/12/20',
    endDate: '2027/01/20',
    place: '實地（臺北市）',
    devices: ['iPhone 15'],
    intro:
      '測試下單後的即時地圖、通知推播與訂單狀態，需要實際在戶外移動時操作。',
    requirements: ['需在臺北市內', '每次測試約 40 分鐘', '車馬費另計'],
  },
  {
    id: 'i2',
    name: '線上記帳網站跨瀏覽器測試',
    owner: '小帳本',
    rating: 4.2,
    reviews: 5,
    category: '金融保險',
    pay: 'NT$ 1,000',
    replyBy: '2026/11/05',
    startDate: '2026/11/03',
    endDate: '2026/11/25',
    place: '遠端',
    devices: ['MacBook Air', 'Windows Chrome'],
    intro: '檢查新增帳目、匯出報表在不同瀏覽器的顯示與操作是否一致。',
    requirements: [
      'Safari、Chrome、Edge 都要測',
      '不需要真實帳戶資料，平台會提供測試帳號',
    ],
  },
]

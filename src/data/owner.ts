// Mock data: the company on SendEnvDialog, and 推薦 QA

import type { AvatarShape } from '../../shared/avatar-shapes'

type Company = {
  realName: string
  email: string
  phone: string
  // name is the company name, not the person (that is realName)
  name: string
  taxId: string | null
  industryTag: { id: string; category: 'industry'; name: string }
  address: string
}

export const owner: Company = {
  realName: '王大明',
  email: 'daming.wang@example.com',
  phone: '0922123456',
  name: '好買股份有限公司',
  taxId: '12345678',
  industryTag: { id: 'tag-industry-1', category: 'industry', name: '電商零售' },
  address: '臺北市信義區松仁路 100 號',
}

// 推薦 QA, the same testers on every recruiting project until
// GET /api/projects/{id}/recommendations exists
export const recommendedTesters: {
  id: string
  name: string
  fullName: string
  email: string
  avatarShape: AvatarShape
  rating: number
  reviews: number
  city: string
  years: string
  devices: string[]
  languages: string[]
  interests: string[]
}[] = [
  {
    id: 'r1',
    name: '小明',
    fullName: '許志明',
    email: 'chihming.hsu@example.com',
    avatarShape: 'octastar',
    rating: 5.0,
    reviews: 27,
    city: '新北市',
    years: '5 年以上',
    devices: ['iPhone 16', 'Galaxy S24'],
    languages: ['中文', '英文', '韓文', '泰文'],
    interests: ['科技 3C', 'AI 工具', '理財投資'],
  },
  {
    id: 'r2',
    name: 'Abby',
    fullName: '蔡佩珊',
    email: 'peishan.tsai@example.com',
    avatarShape: 'scallop',
    rating: 4.6,
    reviews: 11,
    city: '高雄市',
    years: '3–5 年',
    devices: ['iPhone 15 Pro'],
    languages: ['中文', '英文', '日文'],
    interests: ['美食料理', '攝影'],
  },
  {
    id: 'r3',
    name: '阿東',
    fullName: '林建宏',
    email: 'chienhung.lin@example.com',
    avatarShape: 'clover',
    rating: 4.8,
    reviews: 19,
    city: '臺中市',
    years: '3–5 年',
    devices: ['Pixel 9', 'MacBook Air'],
    languages: ['中文', '英文'],
    interests: ['手機遊戲', 'Netflix', '健身'],
  },
  {
    id: 'r4',
    name: 'Jane',
    fullName: '陳怡婷',
    email: 'yiting.chen@example.com',
    avatarShape: 'petals',
    rating: 4.9,
    reviews: 33,
    city: '臺北市',
    years: '5 年以上',
    devices: ['iPhone 15', 'iPad Air'],
    languages: ['中文', '英文', '日文'],
    interests: ['動漫', '巴哈姆特動畫瘋', '攝影'],
  },
  {
    id: 'r5',
    name: '阿文',
    fullName: '黃俊傑',
    email: 'chunchieh.huang@example.com',
    avatarShape: 'burst',
    rating: 4.4,
    reviews: 8,
    city: '桃園市',
    years: '1–2 年',
    devices: ['Galaxy S23', 'Windows 筆電'],
    languages: ['中文', '越南文'],
    interests: ['跑步', 'Spotify', '科技 3C'],
  },
  {
    id: 'r6',
    name: 'Howard',
    fullName: '王雅君',
    email: 'yachun.wang@example.com',
    avatarShape: 'leaf',
    rating: 4.7,
    reviews: 15,
    city: '臺南市',
    years: '3–5 年',
    devices: ['iPhone 14', 'Galaxy Tab S9'],
    languages: ['中文', '英文', '韓文'],
    interests: ['瑜伽', 'KKBOX', '閱讀'],
  },
  {
    id: 'r7',
    name: '真真',
    fullName: '李真真',
    email: 'chenchen.li@example.com',
    avatarShape: 'sparkle',
    rating: 4.9,
    reviews: 21,
    city: '新竹市',
    years: '3–5 年',
    devices: ['iPhone 16 Pro', 'MacBook Pro'],
    languages: ['中文', '英文'],
    interests: ['Netflix', '咖啡／茶飲', '攝影'],
  },
  {
    id: 'r8',
    name: 'Amer',
    fullName: '張文彬',
    email: 'wenpin.chang@example.com',
    avatarShape: 'asterisk',
    rating: 4.5,
    reviews: 9,
    city: '臺北市',
    years: '1–2 年',
    devices: ['Galaxy S24', 'Windows 筆電'],
    languages: ['中文', '英文', '西班牙文'],
    interests: ['手機遊戲', '球類運動', '科技 3C'],
  },
  {
    id: 'r9',
    name: 'Janet',
    fullName: '吳佳玲',
    email: 'chialing.wu@example.com',
    avatarShape: 'seal',
    rating: 4.8,
    reviews: 24,
    city: '高雄市',
    years: '5 年以上',
    devices: ['iPhone 15', 'iPad Pro'],
    languages: ['中文', '英文', '日文'],
    interests: ['追星', '日韓文化／K-pop', 'Spotify'],
  },
  {
    id: 'r10',
    name: '阿哲',
    fullName: '周哲維',
    email: 'chewei.chou@example.com',
    avatarShape: 'halves',
    rating: 4.6,
    reviews: 13,
    city: '新北市',
    years: '3–5 年',
    devices: ['Pixel 8', 'Chromebook'],
    languages: ['中文', '英文'],
    interests: ['騎腳踏車', 'Podcast', 'AI 工具'],
  },
  {
    id: 'r11',
    name: 'Hew',
    fullName: '劉修文',
    email: 'hsiuwen.liu@example.com',
    avatarShape: 'scallop',
    rating: 4.3,
    reviews: 6,
    city: '彰化縣',
    years: '未滿 1 年',
    devices: ['iPhone 13'],
    languages: ['中文', '英文', '泰文'],
    interests: ['美食料理', 'YouTube Premium', '健身'],
  },
  {
    id: 'r12',
    name: 'Hall',
    fullName: '鄭浩然',
    email: 'haojan.cheng@example.com',
    avatarShape: 'octastar',
    rating: 4.7,
    reviews: 17,
    city: '臺北市',
    years: '1–2 年',
    devices: ['Galaxy Z Fold6', 'MacBook Air'],
    languages: ['中文', '英文', '德文'],
    interests: ['展覽／博物館', '閱讀', '理財投資'],
  },
]

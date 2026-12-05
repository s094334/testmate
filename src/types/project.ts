import type { AvatarShape } from '../../shared/avatar-shapes'

export type ProjectStatus =
  | 'PENDING_NDA'
  | 'PENDING_PAYMENT'
  | 'FUNDED'
  | 'TESTING'
  | 'SUBMITTED'
  | 'DISPUTED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REFUNDED'

export type Payout = {
  bankCode: string
  branchCode: string
  accountNumber: string
  holderName: string
}

// A project the tester has joined. For finished projects, `due` is the end date.
// needsAction: the tester has something to do
export type JoinedProject = {
  id: string
  name: string
  owner: string
  due: string
  devices: string[]
  status: ProjectStatus
  needsAction: boolean
}

// What the tester's project page shows on top of JoinedProject
export type JoinedProjectDetail = {
  rating: number | null // null：還沒有評價
  reviews: number
  // The company owner's user id, which 公司評價 needs; the mock projects have none
  ownerId?: string
  intro: string
  requirements: string[]
  place: string
  startDate: string
  endDate: string
  pay: string
  ndaDeadline?: string
  // ISO time with the offset; only while waiting for the owner to pay
  payDeadline?: string
  // Only after the owner has paid
  ownerName?: string
  ownerEmail?: string
  howToTest?: string
  successCriteria?: string
  // ISO times with the offset, each only in its own status:
  // TESTING, DISPUTED, COMPLETED (before the first rating)
  submitDeadline?: string
  disputeDeadline?: string
  rateDeadline?: string
  // SUBMITTED, COMPLETED
  submittedAt?: string
  paidAt?: string
  // A real engagement only, from the ledger once 驗收通過 has paid out
  settlement?: { platformFee: number; payout: number; settledAt: string }
  // 收益明細's 收款人: tester_contact for a real engagement
  payeeName?: string
  // 收益明細's 收款帳戶: mock projects only, as the payout account API is P1
  payoutAccount?: Payout
}

export type OwnerProject = {
  id: string
  name: string
  summary: string
  details: { location: string; equipment: string; testPeriod: string }
  recruitmentStatus: 'recruiting' | 'closed' | 'cancelled'
  endsAt: string
  // Same statuses as the tester side (the API never returns CANCELLED here)
  engagement: {
    id: string
    status: ProjectStatus
    testerName: string
  } | null
  createdAt: string
}

// applied: applied by themselves; noreply: invited, no answer yet; declined: the owner declined
export type RecruitCandidate = {
  id: string
  // A real tester's user id, which （N 則評論） needs; the mock testers have none
  testerId?: string
  name: string
  fullName: string
  email: string
  avatarShape: AvatarShape
  rating: number | null // null：還沒有評價
  reviews: number
  city: string
  years: string
  devices: string[]
  languages: string[]
  interests: string[]
  status: 'interest' | 'applied' | 'noreply' | 'declined'
  invitedAt?: string
}

// The picked tester, shown unmasked on 測試進度
export type EngagedTester = Pick<
  RecruitCandidate,
  | 'testerId'
  | 'fullName'
  | 'email'
  | 'avatarShape'
  | 'rating'
  | 'reviews'
  | 'city'
  | 'years'
  | 'devices'
  | 'languages'
>

export type EngagementDetails = {
  tester: EngagedTester
  // PENDING_PAYMENT
  ndaSignedAt?: string
  // TESTING. submitDeadline is an ISO time with the offset; past it the report is overdue
  startedAt?: string
  submitDeadline?: string
  // SUBMITTED. reviewDeadline is an ISO time with the offset; past it the report
  // passes on its own. rejectionCount is how many times the owner has returned it
  // (rejection_count); the 3rd return moves the project to DISPUTED
  submittedAt?: string
  reviewDeadline?: string
  rejectionCount?: number
  // DISPUTED. ISO time with the offset; both sides pick a result before it
  disputeDeadline?: string
  // COMPLETED (before the first rating). ISO time with the offset
  rateDeadline?: string
}

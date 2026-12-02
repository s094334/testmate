import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from './client'
import type {
  Attachment,
  CreatedPayment,
  Dispute,
  DisputeChoice,
  Engagement,
  EngagementSummary,
  Nda,
  SaveReportBody,
  TestReport,
} from './types'

export function useEngagements() {
  return useQuery({
    queryKey: ['engagements', 'list'],
    queryFn: () => request<{ items: EngagementSummary[] }>('/api/engagements'),
  })
}

export function useEngagement(
  id: string,
  enabled = true,
  refetchInterval: number | false = false
) {
  return useQuery({
    queryKey: ['engagements', id],
    queryFn: () => request<Engagement>(`/api/engagements/${id}`),
    enabled,
    refetchInterval,
  })
}

export function useNda(id: string) {
  return useQuery({
    queryKey: ['engagements', id, 'nda'],
    queryFn: () => request<Nda>(`/api/engagements/${id}/nda`),
  })
}

export function useSignNda(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      request<Engagement>(`/api/engagements/${id}/sign-nda`, {
        method: 'POST',
      }),
    // Returns the refetch, so the mutation stays pending until the
    // engagement, the list and the nda have all been read again.
    // ['engagements'] covers all three
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    // Any failure, not only a 409: a reply lost on the way may still have
    // signed. Returns the refetch, so the page sees the engagement as it is
    // now by the time the mutation fails
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// Gives the form the page posts to 藍新. The engagement changes only when
// 藍新's notice comes in, so a success reads nothing again. A failure
// refetches as useSignNda does: after a 409 the engagement may no longer be
// PENDING_PAYMENT
export function useCreatePayment(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      request<CreatedPayment>(`/api/engagements/${id}/payments`, {
        method: 'POST',
      }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// For development only: makes the engagement FUNDED at once, standing in for
// the payment page and 藍新's notice, which cannot reach a local machine.
// The API answers 404 on dev and the live site. Refetches as useSignNda does
export function useSimulatePayment(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      request<Engagement>(`/api/engagements/${id}/simulate-payment`, {
        method: 'POST',
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// Refetches as useSignNda does
export function useProvideEnvironment(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      request<Engagement>(`/api/engagements/${id}/provide-environment`, {
        method: 'POST',
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// Refetches as useSignNda does
export function useStartTesting(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      request<Engagement>(`/api/engagements/${id}/start`, { method: 'POST' }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

export function useReport(id: string, enabled = true) {
  return useQuery({
    queryKey: ['engagements', id, 'report'],
    queryFn: () => request<TestReport>(`/api/engagements/${id}/report`),
    enabled,
  })
}

// The page keeps what is typed; the saved report only goes into the cache,
// so 已儲存 shows the time from the reply. On a failure the engagement is
// read again: after a 409 it may no longer be TESTING, and the page leaves
export function useSaveReport(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: SaveReportBody) =>
      request<TestReport>(`/api/engagements/${id}/report`, {
        method: 'PUT',
        body,
      }),
    onSuccess: (report) =>
      queryClient.setQueryData(['engagements', id, 'report'], report),
    onError: () =>
      queryClient.invalidateQueries({
        queryKey: ['engagements', id],
        exact: true,
      }),
  })
}

export function useUploadAttachment(id: string) {
  return useMutation({
    mutationFn: (file: File) =>
      request<Attachment>(`/api/engagements/${id}/attachments`, {
        method: 'POST',
        file,
      }),
  })
}

// Refetches as useSignNda does
export function useApprove(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      request<Engagement>(`/api/engagements/${id}/approve`, {
        method: 'POST',
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// Refetches as useSignNda does
export function useReject(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (reason: string) =>
      request<Engagement>(`/api/engagements/${id}/reject`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

export function useDispute(id: string, enabled = true) {
  return useQuery({
    queryKey: ['engagements', id, 'dispute'],
    queryFn: () => request<Dispute>(`/api/engagements/${id}/dispute`),
    enabled,
  })
}

// Refetches as useSignNda does, the dispute included
export function useChooseDispute(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (choice: DisputeChoice) =>
      request<Dispute>(`/api/engagements/${id}/dispute/choices`, {
        method: 'POST',
        body: { choice },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// Refetches as useSignNda does
export function useRefund(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      request<Engagement>(`/api/engagements/${id}/refund`, {
        method: 'POST',
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// Refetches as useSignNda does
export function useExtendDeadline(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (newDueAt: Date) =>
      request<Engagement>(`/api/engagements/${id}/extend-deadline`, {
        method: 'POST',
        body: { new_due_at: newDueAt.toISOString() },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// Refetches as useSignNda does
export function useSubmitReport(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      request<Engagement>(`/api/engagements/${id}/submit-report`, {
        method: 'POST',
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

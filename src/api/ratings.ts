import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from './client'
import type { ReceivedRatings, SubmittedRating } from './types'

export function useRatings(userId: string) {
  return useQuery({
    queryKey: ['ratings', userId],
    queryFn: () => request<ReceivedRatings>(`/api/ratings?user_id=${userId}`),
  })
}

// POST for the first rating, PUT with the id of my_rating after that.
// Refetches as useSignNda does: a POST whose reply was lost leaves my_rating
// set, so the next try is a PUT
export function useSaveRating(engagementId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      ratingId,
      score,
      comment,
    }: {
      ratingId: string | undefined
      score: number
      comment: string
    }) =>
      ratingId
        ? request<SubmittedRating>(`/api/ratings/${ratingId}`, {
            method: 'PUT',
            body: { score, comment },
          })
        : request<SubmittedRating>('/api/ratings', {
            method: 'POST',
            body: { engagement_id: engagementId, score, comment },
          }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['engagements'] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ['engagements'] }),
  })
}

// The API has no field for the rate dialogs' reasons, so they go before the
// comment, all joined by 、: 報告詳細且清楚、準時交件、評論
export function joinComment(reasons: string[], comment: string) {
  return [...reasons, comment].filter(Boolean).join('、')
}

// Undoes joinComment. The leading parts that are reasons the dialog knows
// become the checked reasons; the rest is the comment, which may hold 、 too
export function splitComment(text: string, knownReasons: string[]) {
  const parts = text.split('、')
  const reasons: string[] = []
  for (const part of parts) {
    if (!knownReasons.includes(part)) break
    reasons.push(part)
  }

  return { reasons, comment: parts.slice(reasons.length).join('、') }
}

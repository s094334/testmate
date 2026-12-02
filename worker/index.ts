import { OpenAPIHono } from '@hono/zod-openapi'
import { HTTPException } from 'hono/http-exception'
import {
  createApplication,
  createApplicationRoute,
} from './applications/create'
import {
  declineApplication,
  declineApplicationRoute,
} from './applications/decline'
import { listApplications, listApplicationsRoute } from './applications/list'
import {
  selectApplication,
  selectApplicationRoute,
} from './applications/select'
import { getAttachment, getAttachmentRoute } from './attachments/get'
import { getCompany, getCompanyRoute } from './auth/get-company'
import { getProfile, getProfileRoute } from './auth/get-profile'
import { getSession, getSessionRoute } from './auth/get-session'
import { listOwnProjects, listOwnProjectsRoute } from './auth/list-own-projects'
import { login, loginRoute } from './auth/login'
import { logout, logoutRoute } from './auth/logout'
import { register, registerRoute } from './auth/register'
import { saveCompany, saveCompanyRoute } from './auth/save-company'
import { saveProfile, saveProfileRoute } from './auth/save-profile'
import { approve, approveRoute } from './engagements/approve'
import { createPayment, createPaymentRoute } from './engagements/create-payment'
import {
  extendDeadline,
  extendDeadlineRoute,
} from './engagements/extend-deadline'
import { getEngagement, getEngagementRoute } from './engagements/get'
import { getNda, getNdaRoute } from './engagements/get-nda'
import { getReport, getReportRoute } from './engagements/get-report'
import { listEngagements, listEngagementsRoute } from './engagements/list'
import {
  provideEnvironment,
  provideEnvironmentRoute,
} from './engagements/provide-environment'
import { chooseDispute, chooseDisputeRoute } from './engagements/choose-dispute'
import { getDispute, getDisputeRoute } from './engagements/get-dispute'
import { refund, refundRoute } from './engagements/refund'
import { reject, rejectRoute } from './engagements/reject'
import { saveReport, saveReportRoute } from './engagements/save-report'
import { signNda, signNdaRoute } from './engagements/sign-nda'
import {
  simulatePayment,
  simulatePaymentRoute,
} from './engagements/simulate-payment'
import { start, startRoute } from './engagements/start'
import { submitReport, submitReportRoute } from './engagements/submit-report'
import {
  uploadAttachment,
  uploadAttachmentRoute,
} from './engagements/upload-attachment'
import { checkOrigin } from './http/origin'
import { fail, validationFailed } from './http/response'
import { listIssues, listIssuesRoute } from './issues/list'
import { paymentNotice, paymentNoticeRoute } from './payments/notify'
import { paymentReturn, paymentReturnRoute } from './payments/return'
import { createProject, createProjectRoute } from './projects/create'
import { getProject, getProjectRoute } from './projects/get'
import { listProjects, listProjectsRoute } from './projects/list'
import { createRating, createRatingRoute } from './ratings/create'
import { listRatings, listRatingsRoute } from './ratings/list'
import { updateRating, updateRatingRoute } from './ratings/update'
import { listTags, listTagsRoute } from './tags/list'

const app = new OpenAPIHono<{ Bindings: Env }>({
  // Any request that fails a route's zod schema gets 400 VALIDATION_FAILED
  defaultHook: (result, c) => {
    if (!result.success) return validationFailed(c, result.error)
  },
}).basePath('/api')

app.use(checkOrigin)

app.openapi(registerRoute, register)
app.openapi(loginRoute, login)
app.openapi(logoutRoute, logout)
app.openapi(getSessionRoute, getSession)
app.openapi(getProfileRoute, getProfile)
app.openapi(saveProfileRoute, saveProfile)
app.openapi(getCompanyRoute, getCompany)
app.openapi(saveCompanyRoute, saveCompany)
app.openapi(listOwnProjectsRoute, listOwnProjects)
app.openapi(createProjectRoute, createProject)
app.openapi(listProjectsRoute, listProjects)
app.openapi(getProjectRoute, getProject)
app.openapi(createApplicationRoute, createApplication)
app.openapi(listApplicationsRoute, listApplications)
app.openapi(selectApplicationRoute, selectApplication)
app.openapi(declineApplicationRoute, declineApplication)
app.openapi(listEngagementsRoute, listEngagements)
app.openapi(getEngagementRoute, getEngagement)
app.openapi(getNdaRoute, getNda)
app.openapi(signNdaRoute, signNda)
app.openapi(createPaymentRoute, createPayment)
app.openapi(paymentNoticeRoute, paymentNotice)
app.openapi(paymentReturnRoute, paymentReturn)
// Temporary, remove after 藍新
app.openapi(simulatePaymentRoute, simulatePayment)
app.openapi(provideEnvironmentRoute, provideEnvironment)
app.openapi(startRoute, start)
app.openapi(uploadAttachmentRoute, uploadAttachment)
app.openapi(getAttachmentRoute, getAttachment)
app.openapi(getReportRoute, getReport)
app.openapi(saveReportRoute, saveReport)
app.openapi(submitReportRoute, submitReport)
app.openapi(approveRoute, approve)
app.openapi(rejectRoute, reject)
app.openapi(extendDeadlineRoute, extendDeadline)
app.openapi(refundRoute, refund)
app.openapi(getDisputeRoute, getDispute)
app.openapi(chooseDisputeRoute, chooseDispute)
app.openapi(listIssuesRoute, listIssues)
app.openapi(listRatingsRoute, listRatings)
app.openapi(createRatingRoute, createRating)
app.openapi(updateRatingRoute, updateRating)
app.openapi(listTagsRoute, listTags)

app.notFound((c) => fail(c, 404, 'NOT_FOUND', '找不到這個 API'))

app.onError((err, c) => {
  // Body that is not JSON, or sent without Content-Type: application/json
  if (
    err instanceof HTTPException &&
    (err.status === 400 || err.status === 415)
  ) {
    return fail(c, 400, 'VALIDATION_FAILED', '請求格式錯誤')
  }
  console.error(err)
  return fail(c, 500, 'INTERNAL_ERROR', '發生錯誤，請稍後再試')
})

export default app

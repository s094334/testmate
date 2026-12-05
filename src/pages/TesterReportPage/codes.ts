import type {
  IssueFrequency,
  IssueSeverity,
  IssueType,
  LanguageIssueType,
  SaveReportBody,
  TestReport,
} from '@/api/types'
import type { ReportBug, ReportItem } from '@/types/report'

// The words on screen stay here; the API only knows the codes
const issueTypes: Record<ReportBug['type'], IssueType> = {
  Bug: 'bug',
  語言: 'localization',
  建議: 'suggestion',
  介面體驗: 'ux',
  效能: 'performance',
  其他: 'other',
}
const severities: Record<ReportBug['priority'], IssueSeverity> = {
  致命: 'critical',
  嚴重: 'major',
  一般: 'normal',
  輕微: 'minor',
}
const frequencies: Record<ReportBug['frequency'], IssueFrequency> = {
  每次都會發生: 'always',
  偶爾才發生: 'sometimes',
  無法穩定重置: 'hard_to_reproduce',
}
const languageIssues: Record<ReportBug['languageIssue'], LanguageIssueType> = {
  錯字: 'typo',
  翻譯不自然: 'unnatural',
  文字被截斷: 'truncated',
}

function labelOf<Label extends string, Code extends string>(
  codes: Record<Label, Code>,
  code: Code
) {
  return (Object.keys(codes) as Label[]).find(
    (label) => codes[label] === code
  ) as Label
}

// The saved draft as the page holds it, or undefined before the first save,
// when the page starts with one empty row and one empty bug
export function draftOf(report: TestReport) {
  if (!report.saved_at) return undefined

  return { ...contentOf(report), nextBugNo: report.next_issue_no ?? 1 }
}

// The report in the words on screen: the tester's draft, or for the owner
// the latest submission
export function contentOf(report: TestReport) {
  return {
    env: report.environment ?? '',
    items: report.results.map((result): ReportItem => ({
      id: result.id,
      title: result.title ?? '',
      steps: result.steps ?? '',
      result: result.actual_result ?? '',
      pass: result.result === null ? null : result.result === 'pass',
      bugRef: result.issue_nos
        .map((no) => String(no).padStart(2, '0'))
        .join('、'),
    })),
    bugs: report.issues.map((issue): ReportBug => ({
      id: issue.id,
      no: issue.no,
      type: labelOf(issueTypes, issue.type),
      title: issue.title ?? '',
      env: issue.environment ?? '',
      steps: issue.steps ?? '',
      priority: labelOf(severities, issue.severity),
      frequency: labelOf(frequencies, issue.frequency),
      location: issue.screen_location ?? '',
      original: issue.original_text ?? '',
      languageIssue: issue.language_issue_type
        ? labelOf(languageIssues, issue.language_issue_type)
        : '錯字',
      suggestion: issue.suggested_text ?? '',
      files: issue.attachments.map((attachment) => ({
        id: attachment.id,
        name: attachment.file_name,
      })),
    })),
  }
}

// 相關 bug is typed freely, e.g. 01、03: every number in it is a bug number.
// A number with no bug is left for PUT to refuse, so the tester sees why
export function bodyOf(
  env: string,
  items: ReportItem[],
  bugs: ReportBug[]
): SaveReportBody {
  return {
    environment: env,
    results: items.map((item) => ({
      id: item.id,
      title: item.title,
      steps: item.steps,
      actual_result: item.result,
      result: item.pass === null ? null : item.pass ? 'pass' : 'fail',
      issue_nos:
        item.pass === false
          ? [...new Set(item.bugRef.match(/\d+/g)?.map(Number))]
          : [],
    })),
    issues: bugs.map((bug) => ({
      no: bug.no,
      type: issueTypes[bug.type],
      severity: severities[bug.priority],
      frequency: frequencies[bug.frequency],
      title: bug.title,
      environment: bug.env,
      steps: bug.steps,
      screen_location: bug.location,
      original_text: bug.original,
      language_issue_type: languageIssues[bug.languageIssue],
      suggested_text: bug.suggestion,
      attachment_ids: bug.files.flatMap((file) => (file.id ? [file.id] : [])),
    })),
  }
}

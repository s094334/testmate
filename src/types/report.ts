// One row of 測試結果, all filled in by the tester.
// bugRef: the related bugs as typed by the tester, e.g. 01、03 (only when pass is false)
// id: made when the row is added; a real engagement keeps it from the first save on
export type ReportItem = {
  id: string
  title: string
  steps: string
  result: string
  pass: boolean | null
  bugRef: string
}

// 語言 uses location, original, languageIssue and suggestion;
// every other type uses title, env and steps.
// no: given when the bug is added; numbers of deleted bugs are never reused
export type ReportBug = {
  id: string
  no: number
  type: 'Bug' | '語言' | '建議' | '介面體驗' | '效能' | '其他'
  title: string
  env: string
  steps: string
  priority: '致命' | '嚴重' | '一般' | '輕微'
  frequency: '每次都會發生' | '偶爾才發生' | '無法穩定重置'
  location: string
  original: string
  languageIssue: '錯字' | '翻譯不自然' | '文字被截斷'
  suggestion: string
  files: ReportFile[]
}

// A screenshot or video on a bug. id: on a real engagement, the uploaded
// file's id; the mock projects only have the name
export type ReportFile = { id?: string; name: string }

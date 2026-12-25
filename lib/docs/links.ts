import type { ICellData } from "@univerjs/presets"
import type { Cell } from "exceljs"

/** A link stored behind other text, such as "Apply here" imported from Excel. */
type HiddenLink = { url: string; label: string }

const URL_PATTERN = /https?:\/\/[^\s<>"'`]+/gi
const HYPERLINK_FORMULA = /^=?\s*HYPERLINK\(\s*"([^"]+)"/i
const BRACKETS: Record<string, string> = { ")": "(", "]": "[", "}": "{" }

/** Only web addresses are ever opened: no scripts, files or app protocols. */
export function isWebLink(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/** Drops sentence punctuation after a link, keeping brackets that belong to it. */
function trimLink(link: string): string {
  for (;;) {
    const last = link.slice(-1)
    const open = BRACKETS[last]
    const unbalanced = open && link.split(open).length < link.split(last).length
    if (!unbalanced && !".,;:!?".includes(last)) return link
    link = link.slice(0, -1)
  }
}

export function findLink(text: string): string | undefined {
  for (const [match] of text.matchAll(URL_PATTERN)) {
    const link = trimLink(match)
    if (isWebLink(link)) return link
  }
}

/** The address written inside `=HYPERLINK("…", "label")`. */
export function formulaLink(formula: string | undefined): string | undefined {
  const link = formula?.match(HYPERLINK_FORMULA)?.[1]
  return link && isWebLink(link) ? link : undefined
}

function cellText(cell: ICellData): string {
  return String(cell.p?.body?.dataStream ?? cell.v ?? "").trim()
}

export function withHiddenLink(url: string, label: string) {
  return { link: { url, label: label.trim() } satisfies HiddenLink }
}

/** Ignored once the cell's text changes, so an edit never keeps a stale link. */
export function hiddenLink(cell: ICellData): string | undefined {
  const link = cell.custom?.link as HiddenLink | undefined
  if (link && link.label === cellText(cell) && isWebLink(link.url))
    return link.url
}

export function cellLink(cell: ICellData): string | undefined {
  return (
    hiddenLink(cell) ??
    formulaLink(cell.f ?? undefined) ??
    findLink(cellText(cell))
  )
}

/** ExcelJS returns a rich-text object, not a string, for formatted link labels. */
export function excelCellText(cell: Cell): string {
  const text: unknown = cell.text
  if (typeof text !== "object" || !text) return String(text ?? "")
  const runs = (text as { richText?: { text: string }[] }).richText
  return runs?.map((run) => run.text).join("") ?? ""
}

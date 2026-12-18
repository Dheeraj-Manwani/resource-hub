import type { prompts } from "@/lib/db/schema"

export type PromptDto = {
  id: string
  /** A prompt lives in the library; a project and a folder are both optional. */
  projectId: string | null
  folderId: string | null
  title: string
  body: string
  createdAt: string
  updatedAt: string
}

export const PROMPT_TITLE_MAX = 200
export const PROMPT_BODY_MAX = 50_000

/** A blank title falls back to the first non-empty line, so every prompt stays
 * recognisable. Shared by the server (what is stored) and the client (what the
 * optimistic card shows) so the two never disagree. */
export function resolvePromptTitle(
  title: string | null | undefined,
  body: string
) {
  const typed = (title ?? "").trim()
  if (typed) return typed.slice(0, PROMPT_TITLE_MAX)
  const first = body.split(/\r?\n/).find((line) => line.trim()) ?? ""
  const line = first.trim()
  return line.length > 60
    ? `${line.slice(0, 60).trimEnd()}…`
    : line || "Untitled"
}

export function toPromptDto(row: typeof prompts.$inferSelect): PromptDto {
  return {
    id: row.id,
    projectId: row.projectId,
    folderId: row.folderId,
    title: row.title,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

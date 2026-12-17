import "server-only"

import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm"
import { uuidv7 } from "uuidv7"

import { db } from "@/lib/db"
import { projects, prompts } from "@/lib/db/schema"
import {
  resolvePromptTitle,
  toPromptDto,
  type PromptDto,
} from "@/lib/prompts/dto"
import { notFound } from "@/lib/server/api"

async function ownsProject(userId: string, projectId: string) {
  const [row] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1)
  return !!row
}

/** Prompts for the given projects, newest-edited first. */
export async function listPrompts(
  userId: string,
  projectIds: string[]
): Promise<PromptDto[]> {
  if (!projectIds.length) return []
  const rows = await db
    .select()
    .from(prompts)
    .where(
      and(
        eq(prompts.userId, userId),
        inArray(prompts.projectId, projectIds),
        isNull(prompts.deletedAt)
      )
    )
    .orderBy(desc(prompts.updatedAt))
  return rows.map(toPromptDto)
}

/** Every live prompt the user owns, for the JSON export. */
export async function listAllPrompts(userId: string): Promise<PromptDto[]> {
  const rows = await db
    .select()
    .from(prompts)
    .where(and(eq(prompts.userId, userId), isNull(prompts.deletedAt)))
    .orderBy(desc(prompts.createdAt))
  return rows.map(toPromptDto)
}

/** Returns null when the project isn't the caller's. A retried create with the
 * same `clientId` returns the row it already made instead of a duplicate. */
export async function createPrompt(
  userId: string,
  input: {
    clientId?: string
    projectId: string
    title?: string | null
    body: string
  }
): Promise<PromptDto | null> {
  if (!(await ownsProject(userId, input.projectId))) return null
  const id = input.clientId ?? uuidv7()
  const [row] = await db
    .insert(prompts)
    .values({
      id,
      userId,
      projectId: input.projectId,
      title: resolvePromptTitle(input.title, input.body),
      body: input.body,
    })
    .onConflictDoNothing()
    .returning()
  if (row) return toPromptDto(row)
  const [existing] = await db
    .select()
    .from(prompts)
    .where(and(eq(prompts.id, id), eq(prompts.userId, userId)))
  return existing ? toPromptDto(existing) : null
}

export async function updatePrompt(
  userId: string,
  id: string,
  patch: { title?: string | null; body?: string }
): Promise<PromptDto> {
  const [current] = await db
    .select()
    .from(prompts)
    .where(
      and(
        eq(prompts.id, id),
        eq(prompts.userId, userId),
        isNull(prompts.deletedAt)
      )
    )
  if (!current) throw notFound("Prompt")
  const body = patch.body ?? current.body
  // An explicit blank title re-derives from the body; omitting it keeps the old one.
  const title =
    patch.title === undefined
      ? current.title
      : resolvePromptTitle(patch.title, body)
  if (body === current.body && title === current.title)
    return toPromptDto(current)
  const [row] = await db
    .update(prompts)
    .set({ title, body })
    .where(and(eq(prompts.id, id), eq(prompts.userId, userId)))
    .returning()
  return toPromptDto(row)
}

export async function deletePrompt(
  userId: string,
  id: string
): Promise<boolean> {
  const result = await db
    .update(prompts)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(prompts.id, id),
        eq(prompts.userId, userId),
        isNull(prompts.deletedAt)
      )
    )
    .returning({ id: prompts.id })
  return result.length > 0
}

export async function listTrashedPrompts(userId: string, limit: number) {
  return db
    .select({
      id: prompts.id,
      title: prompts.title,
      deletedAt: prompts.deletedAt,
    })
    .from(prompts)
    .where(and(eq(prompts.userId, userId), isNotNull(prompts.deletedAt)))
    .orderBy(desc(prompts.deletedAt))
    .limit(limit)
}

import "server-only"

import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm"
import { uuidv7 } from "uuidv7"

import { db } from "@/lib/db"
import { projects, promptFolders, prompts } from "@/lib/db/schema"
import {
  resolvePromptTitle,
  toPromptDto,
  type PromptDto,
} from "@/lib/prompts/dto"
import { badRequest, notFound } from "@/lib/server/api"

/** A prompt may only point at the caller's own project and folder. */
async function assertPlacement(
  userId: string,
  target: { projectId?: string | null; folderId?: string | null }
) {
  if (target.projectId) {
    const [row] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(
          eq(projects.id, target.projectId),
          eq(projects.userId, userId),
          isNull(projects.deletedAt)
        )
      )
      .limit(1)
    if (!row) throw badRequest("Project not found")
  }
  if (target.folderId) {
    const [row] = await db
      .select({ id: promptFolders.id })
      .from(promptFolders)
      .where(
        and(
          eq(promptFolders.id, target.folderId),
          eq(promptFolders.userId, userId)
        )
      )
      .limit(1)
    if (!row) throw badRequest("Folder not found")
  }
}

/** Newest-edited first: the given projects' prompts, or with no list the
 * whole library. */
export async function listPrompts(
  userId: string,
  projectIds?: string[]
): Promise<PromptDto[]> {
  if (projectIds && !projectIds.length) return []
  const rows = await db
    .select()
    .from(prompts)
    .where(
      and(
        eq(prompts.userId, userId),
        projectIds ? inArray(prompts.projectId, projectIds) : undefined,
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

/** A retried create with the same `clientId` returns the row it already made
 * instead of a duplicate; null if that id belongs to someone else. */
export async function createPrompt(
  userId: string,
  input: {
    clientId?: string
    projectId?: string | null
    folderId?: string | null
    title?: string | null
    body: string
  }
): Promise<PromptDto | null> {
  await assertPlacement(userId, input)
  const id = input.clientId ?? uuidv7()
  const [row] = await db
    .insert(prompts)
    .values({
      id,
      userId,
      projectId: input.projectId ?? null,
      folderId: input.folderId ?? null,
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
  patch: {
    title?: string | null
    body?: string
    projectId?: string | null
    folderId?: string | null
  }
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
  const projectId =
    patch.projectId === undefined ? current.projectId : patch.projectId
  const folderId =
    patch.folderId === undefined ? current.folderId : patch.folderId
  const edited = body !== current.body || title !== current.title
  const moved = projectId !== current.projectId || folderId !== current.folderId
  if (!edited && !moved) return toPromptDto(current)
  // Only check what is changing: an untouched project may be in Trash.
  await assertPlacement(userId, {
    projectId: projectId === current.projectId ? null : projectId,
    folderId: folderId === current.folderId ? null : folderId,
  })
  const [row] = await db
    .update(prompts)
    .set({
      title,
      body,
      projectId,
      folderId,
      // Re-filing isn't an edit, so it keeps the "updated" time and order.
      ...(edited ? {} : { updatedAt: current.updatedAt }),
    })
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

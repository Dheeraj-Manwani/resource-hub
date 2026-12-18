import "server-only"

import { and, eq } from "drizzle-orm"
import { uuidv7 } from "uuidv7"

import { db } from "@/lib/db"
import { promptFolders, prompts, user } from "@/lib/db/schema"
import {
  canPlaceFolder,
  FOLDER_MAX_DEPTH,
  type PromptFolderDto,
} from "@/lib/prompts/folders"
import { badRequest, notFound } from "@/lib/server/api"

const columns = {
  id: promptFolders.id,
  parentId: promptFolders.parentId,
  name: promptFolders.name,
}

const PLACEMENT_ERROR = `A folder can't go inside itself, and folders nest ${FOLDER_MAX_DEPTH} levels at most`

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** Locks the owner's row so two tree changes can't interleave into a cycle or
 * an over-deep branch, then returns the tree. */
async function lockedFolders(tx: Tx, userId: string) {
  await tx
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, userId))
    .for("no key update")
  return tx
    .select(columns)
    .from(promptFolders)
    .where(eq(promptFolders.userId, userId))
}

export async function listPromptFolders(
  userId: string
): Promise<PromptFolderDto[]> {
  return db
    .select(columns)
    .from(promptFolders)
    .where(eq(promptFolders.userId, userId))
}

/** A retried create with the same `clientId` returns the folder it made. */
export async function createPromptFolder(
  userId: string,
  input: { clientId?: string; name: string; parentId?: string | null }
): Promise<PromptFolderDto> {
  const id = input.clientId ?? uuidv7()
  const parentId = input.parentId ?? null
  return db.transaction(async (tx) => {
    const folders = await lockedFolders(tx, userId)
    const existing = folders.find((folder) => folder.id === id)
    if (existing) return existing
    if (!canPlaceFolder(folders, null, parentId))
      throw badRequest(PLACEMENT_ERROR)
    const [row] = await tx
      .insert(promptFolders)
      .values({ id, userId, parentId, name: input.name })
      .returning(columns)
    return row
  })
}

export async function updatePromptFolder(
  userId: string,
  id: string,
  patch: { name?: string; parentId?: string | null }
): Promise<PromptFolderDto> {
  return db.transaction(async (tx) => {
    const folders = await lockedFolders(tx, userId)
    if (!folders.some((folder) => folder.id === id)) throw notFound("Folder")
    if (
      patch.parentId !== undefined &&
      !canPlaceFolder(folders, id, patch.parentId)
    )
      throw badRequest(PLACEMENT_ERROR)
    const [row] = await tx
      .update(promptFolders)
      .set(patch)
      .where(and(eq(promptFolders.id, id), eq(promptFolders.userId, userId)))
      .returning(columns)
    return row
  })
}

/** Removes only the folder: its subfolders and prompts (trashed ones too, so a
 * restore lands somewhere sensible) move up to its parent. */
export async function deletePromptFolder(
  userId: string,
  id: string
): Promise<void> {
  await db.transaction(async (tx) => {
    const folders = await lockedFolders(tx, userId)
    const folder = folders.find((candidate) => candidate.id === id)
    if (!folder) throw notFound("Folder")
    await tx
      .update(promptFolders)
      .set({ parentId: folder.parentId })
      .where(
        and(eq(promptFolders.parentId, id), eq(promptFolders.userId, userId))
      )
    await tx
      .update(prompts)
      // Moving up isn't an edit, so keep each prompt's "updated" time.
      .set({ folderId: folder.parentId, updatedAt: prompts.updatedAt })
      .where(and(eq(prompts.folderId, id), eq(prompts.userId, userId)))
    await tx
      .delete(promptFolders)
      .where(and(eq(promptFolders.id, id), eq(promptFolders.userId, userId)))
  })
}

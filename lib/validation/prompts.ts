import { z } from "zod"

import { PROMPT_BODY_MAX, PROMPT_TITLE_MAX } from "@/lib/prompts/dto"
import { FOLDER_NAME_MAX } from "@/lib/prompts/folders"

export const listPromptsQuerySchema = z.object({
  /** Omitted lists the whole library. */
  projectId: z.uuid().optional(),
  includeDescendants: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
})

const title = z
  .string()
  .max(PROMPT_TITLE_MAX * 2)
  .nullable()
  .optional()
const body = z.string().max(PROMPT_BODY_MAX)

export const createPromptSchema = z.object({
  clientId: z.uuid().optional(),
  projectId: z.uuid().nullable().optional(),
  folderId: z.uuid().nullable().optional(),
  title,
  body: body.refine((v) => v.trim().length > 0, "A prompt can't be empty"),
})

export const updatePromptSchema = z
  .object({
    projectId: z.uuid().nullable().optional(),
    folderId: z.uuid().nullable().optional(),
    title,
    body: body
      .refine((v) => v.trim().length > 0, "A prompt can't be empty")
      .optional(),
  })
  .refine((v) => Object.values(v).some((value) => value !== undefined), {
    message: "Nothing to update",
  })

const folderName = z.string().trim().min(1).max(FOLDER_NAME_MAX)

export const createPromptFolderSchema = z.object({
  clientId: z.uuid().optional(),
  name: folderName,
  parentId: z.uuid().nullable().optional(),
})

export const updatePromptFolderSchema = z
  .object({
    name: folderName.optional(),
    parentId: z.uuid().nullable().optional(),
  })
  .refine((v) => v.name !== undefined || v.parentId !== undefined, {
    message: "Nothing to update",
  })

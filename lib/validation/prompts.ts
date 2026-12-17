import { z } from "zod"

import { PROMPT_BODY_MAX, PROMPT_TITLE_MAX } from "@/lib/prompts/dto"

export const listPromptsQuerySchema = z.object({
  projectId: z.uuid(),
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
  projectId: z.uuid(),
  title,
  body: body.refine((v) => v.trim().length > 0, "A prompt can't be empty"),
})

export const updatePromptSchema = z
  .object({
    title,
    body: body
      .refine((v) => v.trim().length > 0, "A prompt can't be empty")
      .optional(),
  })
  .refine((v) => v.title !== undefined || v.body !== undefined, {
    message: "Nothing to update",
  })

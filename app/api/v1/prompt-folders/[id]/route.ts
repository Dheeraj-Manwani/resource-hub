import { json, parseBody, parseId, route } from "@/lib/server/api"
import {
  deletePromptFolder,
  updatePromptFolder,
} from "@/lib/server/dal/prompt-folders"
import { requireApiUser } from "@/lib/server/dal/session"
import { writeLimit } from "@/lib/server/rate-limit"
import { updatePromptFolderSchema } from "@/lib/validation/prompts"

type Ctx = RouteContext<"/api/v1/prompt-folders/[id]">

export const PATCH = route(async (request, ctx: Ctx) => {
  const user = await requireApiUser()
  await writeLimit(user.id)
  const id = parseId((await ctx.params).id)
  const patch = await parseBody(request, updatePromptFolderSchema)
  return json(await updatePromptFolder(user.id, id, patch))
})

/** Deletes the folder only; its contents move up a level. */
export const DELETE = route(async (_request, ctx: Ctx) => {
  const user = await requireApiUser()
  await writeLimit(user.id)
  const id = parseId((await ctx.params).id)
  await deletePromptFolder(user.id, id)
  return new Response(null, { status: 204 })
})

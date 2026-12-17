import { json, notFound, parseBody, parseId, route } from "@/lib/server/api"
import { requireApiUser } from "@/lib/server/dal/session"
import { deletePrompt, updatePrompt } from "@/lib/server/dal/prompts"
import { writeLimit } from "@/lib/server/rate-limit"
import { updatePromptSchema } from "@/lib/validation/prompts"

type Ctx = RouteContext<"/api/v1/prompts/[id]">

export const PATCH = route(async (request, ctx: Ctx) => {
  const user = await requireApiUser()
  await writeLimit(user.id)
  const id = parseId((await ctx.params).id)
  const patch = await parseBody(request, updatePromptSchema)
  return json(await updatePrompt(user.id, id, patch))
})

/** Soft delete: the prompt moves to Trash and can be restored from there. */
export const DELETE = route(async (_request, ctx: Ctx) => {
  const user = await requireApiUser()
  await writeLimit(user.id)
  const id = parseId((await ctx.params).id)
  if (!(await deletePrompt(user.id, id))) throw notFound("Prompt")
  return new Response(null, { status: 204 })
})

import {
  badRequest,
  json,
  parseBody,
  parseQuery,
  route,
} from "@/lib/server/api"
import { requireApiUser } from "@/lib/server/dal/session"
import { getDescendantIds } from "@/lib/server/dal/projects"
import { createPrompt, listPrompts } from "@/lib/server/dal/prompts"
import { writeLimit } from "@/lib/server/rate-limit"
import {
  createPromptSchema,
  listPromptsQuerySchema,
} from "@/lib/validation/prompts"

export const GET = route(async (request) => {
  const user = await requireApiUser()
  const query = parseQuery(request, listPromptsQuerySchema)
  const projectIds = !query.projectId
    ? undefined
    : query.includeDescendants
      ? ((await getDescendantIds(user.id, query.projectId)) ?? [
          query.projectId,
        ])
      : [query.projectId]
  return json({ items: await listPrompts(user.id, projectIds) })
})

export const POST = route(async (request) => {
  const user = await requireApiUser()
  await writeLimit(user.id)
  const input = await parseBody(request, createPromptSchema)
  const prompt = await createPrompt(user.id, input)
  if (!prompt) throw badRequest("Couldn't create this prompt")
  return json(prompt, { status: 201 })
})

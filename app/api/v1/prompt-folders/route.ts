import { json, parseBody, route } from "@/lib/server/api"
import {
  createPromptFolder,
  listPromptFolders,
} from "@/lib/server/dal/prompt-folders"
import { requireApiUser } from "@/lib/server/dal/session"
import { writeLimit } from "@/lib/server/rate-limit"
import { createPromptFolderSchema } from "@/lib/validation/prompts"

export const GET = route(async () => {
  const user = await requireApiUser()
  return json({ items: await listPromptFolders(user.id) })
})

export const POST = route(async (request) => {
  const user = await requireApiUser()
  await writeLimit(user.id)
  const input = await parseBody(request, createPromptFolderSchema)
  return json(await createPromptFolder(user.id, input), { status: 201 })
})

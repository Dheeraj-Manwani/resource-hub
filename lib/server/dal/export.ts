import "server-only"

import type { ResourceDto } from "@/lib/resources/dto"
import type { TaskDto } from "@/lib/tasks/types"

import { getProjectTree } from "./projects"
import { listResources } from "./resources"
import { listTagsWithCounts } from "./tags"
import { listTasks } from "./tasks"
import { listQuickNotes } from "./quick-notes"
import { listPromptFolders } from "./prompt-folders"
import { listAllPrompts } from "./prompts"
import { buildHabitExport } from "./habit-export"
import { getHabitPreferences } from "./habit-rewards"

export type ExportDocument = {
  exportedAt: string
  version: 1
  docs: Awaited<ReturnType<typeof listQuickNotes>>
  prompts: Awaited<ReturnType<typeof listAllPrompts>>
  promptFolders: Awaited<ReturnType<typeof listPromptFolders>>
  projects: Awaited<ReturnType<typeof getProjectTree>>
  resources: ResourceDto[]
  tasks: TaskDto[]
  tags: Awaited<ReturnType<typeof listTagsWithCounts>>
  habits: Awaited<ReturnType<typeof buildHabitExport>>
  habitPreferences: Awaited<ReturnType<typeof getHabitPreferences>>
}

/** The whole library as plain JSON: project tree, every resource (with its
 * metadata snapshot and file references), every task (with checklists,
 * linked resources and reminders), and tags. Paginates through the regular
 * list DALs rather than a bespoke query, so export sees exactly what the
 * app sees. */
export async function buildExport(userId: string): Promise<ExportDocument> {
  const resources: ResourceDto[] = []
  let cursor: string | null = null
  do {
    const page = await listResources(userId, {
      limit: 100,
      sort: "created",
      order: "asc",
      cursor: cursor ?? undefined,
    })
    resources.push(...page.items)
    cursor = page.nextCursor
  } while (cursor)

  const tasks: TaskDto[] = []
  cursor = null
  do {
    const page = await listTasks(userId, {
      limit: 200,
      sort: "sortKey",
      order: "asc",
      includeArchived: true,
      cursor: cursor ?? undefined,
    })
    tasks.push(...page.items)
    cursor = page.nextCursor
  } while (cursor)

  const [projects, tags, habits] = await Promise.all([
    getProjectTree(userId),
    listTagsWithCounts(userId),
    buildHabitExport(userId),
  ])

  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    docs: await listQuickNotes(userId),
    prompts: await listAllPrompts(userId),
    promptFolders: await listPromptFolders(userId),
    projects,
    resources,
    tasks,
    tags,
    habits,
    habitPreferences: await getHabitPreferences(userId),
  }
}

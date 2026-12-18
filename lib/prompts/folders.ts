/** Folder, subfolder, sub-subfolder. */
export const FOLDER_MAX_DEPTH = 3
export const FOLDER_NAME_MAX = 80

export type PromptFolderDto = {
  id: string
  parentId: string | null
  name: string
}

export type FolderRow = PromptFolderDto & { depth: number }

const byName = (a: PromptFolderDto, b: PromptFolderDto) =>
  a.name.localeCompare(b.name, undefined, {
    numeric: true,
    sensitivity: "base",
  })

/** `id` and every folder nested under it. */
export function folderSubtreeIds(folders: PromptFolderDto[], id: string) {
  const ids = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const folder of folders) {
      if (folder.parentId && ids.has(folder.parentId) && !ids.has(folder.id)) {
        ids.add(folder.id)
        grew = true
      }
    }
  }
  return ids
}

/** The folder and its ancestors, outermost first. */
export function folderPath(folders: PromptFolderDto[], id: string | null) {
  const byId = new Map(folders.map((folder) => [folder.id, folder]))
  const path: PromptFolderDto[] = []
  let current = id ? byId.get(id) : undefined
  while (current && !path.includes(current)) {
    path.unshift(current)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return path
}

/** Every folder in display order (alphabetical, children under their parent).
 * A folder whose parent is missing is shown at the top level. */
export function flattenFolders(folders: PromptFolderDto[]): FolderRow[] {
  const known = new Set(folders.map((folder) => folder.id))
  const children = new Map<string | null, PromptFolderDto[]>()
  for (const folder of folders) {
    const parent =
      folder.parentId && known.has(folder.parentId) ? folder.parentId : null
    children.set(parent, [...(children.get(parent) ?? []), folder])
  }
  const rows: FolderRow[] = []
  const walk = (parent: string | null, depth: number) => {
    for (const folder of (children.get(parent) ?? []).sort(byName)) {
      rows.push({ ...folder, depth })
      walk(folder.id, depth + 1)
    }
  }
  walk(null, 0)
  return rows
}

/** Whether a new folder (`id` null) or an existing one may sit under
 * `parentId`: never inside itself, and nothing may end up too deep. */
export function canPlaceFolder(
  folders: PromptFolderDto[],
  id: string | null,
  parentId: string | null
) {
  if (parentId && !folders.some((folder) => folder.id === parentId))
    return false
  const moving = id ? folderSubtreeIds(folders, id) : null
  if (parentId && moving?.has(parentId)) return false
  const above = folderPath(folders, parentId).length
  const height = id
    ? Math.max(
        1,
        ...[...moving!].map(
          (child) =>
            folderPath(folders, child).length -
            folderPath(folders, id).length +
            1
        )
      )
    : 1
  return above + height <= FOLDER_MAX_DEPTH
}

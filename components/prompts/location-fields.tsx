"use client"

import { FolderIcon, LayersIcon } from "lucide-react"

import { ProjectSinglePicker } from "@/components/projects/project-picker"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { usePromptFolders } from "@/hooks/queries/prompt-folders"
import { useProjectTree } from "@/hooks/queries/projects"
import { flattenFolders, folderPath } from "@/lib/prompts/folders"

const NONE = "__none__"

/** The two optional places a prompt can be filed: a library folder and a
 * project. */
export function LocationFields({
  folderId,
  projectId,
  onFolderChange,
  onProjectChange,
}: {
  folderId: string | null
  projectId: string | null
  onFolderChange: (id: string | null) => void
  onProjectChange: (id: string | null) => void
}) {
  const { data: folders = [] } = usePromptFolders()
  const { data: projects = [] } = useProjectTree()
  const project = projects.find((p) => p.id === projectId)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={folderId ?? NONE}
        onValueChange={(value) =>
          onFolderChange(!value || value === NONE ? null : value)
        }
      >
        <SelectTrigger size="sm" aria-label="Folder" className="max-w-full">
          <FolderIcon className="size-3.5 text-subtle" />
          <SelectValue>
            {(value: string) =>
              value === NONE
                ? "No folder"
                : folderPath(folders, value)
                    .map((f) => f.name)
                    .join(" / ")
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectItem value={NONE}>No folder</SelectItem>
          {flattenFolders(folders).map((folder) => (
            <SelectItem key={folder.id} value={folder.id}>
              <span style={{ paddingLeft: folder.depth * 12 }}>
                {folder.name}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ProjectSinglePicker
        value={projectId}
        onChange={onProjectChange}
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label="Project"
            className="max-w-full"
          />
        }
      >
        <LayersIcon className="text-subtle" />
        <span className="truncate">{project?.name ?? "No project"}</span>
      </ProjectSinglePicker>
    </div>
  )
}

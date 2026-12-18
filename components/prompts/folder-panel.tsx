"use client"

import {
  ChevronRightIcon,
  FolderIcon,
  FolderInputIcon,
  FolderPlusIcon,
  InboxIcon,
  LayersIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react"
import { useState } from "react"

import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { ItemMenu } from "@/components/ui/item-menu"
import {
  FOLDER_MAX_DEPTH,
  folderSubtreeIds,
  type FolderRow,
  type PromptFolderDto,
} from "@/lib/prompts/folders"
import { cn } from "@/lib/utils"

export const PROMPT_DRAG = "application/x-hub-prompt"
export const FOLDER_DRAG = "application/x-hub-folder"

/** What was dropped on a destination: a prompt or a folder id. */
export type Dropped = { kind: "prompt" | "folder"; id: string }

/** Drop-target wiring for a row; `accepts` limits what it takes. */
function useDropTarget(accepts: string[], onDrop: (item: Dropped) => void) {
  const [over, setOver] = useState(false)
  const takes = (event: React.DragEvent) =>
    accepts.some((type) => event.dataTransfer.types.includes(type))
  return {
    over,
    handlers: {
      onDragOver: (event: React.DragEvent) => {
        if (!takes(event)) return
        event.preventDefault()
        setOver(true)
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: React.DragEvent) => {
        setOver(false)
        if (!takes(event)) return
        event.preventDefault()
        const prompt = event.dataTransfer.getData(PROMPT_DRAG)
        const folder = event.dataTransfer.getData(FOLDER_DRAG)
        if (prompt) onDrop({ kind: "prompt", id: prompt })
        else if (folder) onDrop({ kind: "folder", id: folder })
      },
    },
  }
}

const rowClass =
  "flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm text-text-muted hover:bg-white/[0.04] hover:text-foreground md:h-8"
const selectedClass =
  "bg-surface-raised text-foreground hover:bg-surface-raised"
const overClass = "ring-1 ring-brand bg-brand-soft"

function SpecialRow({
  label,
  icon: Icon,
  count,
  selected,
  accepts,
  onSelect,
  onDrop,
}: {
  label: string
  icon: typeof InboxIcon
  count: number
  selected: boolean
  accepts: string[]
  onSelect: () => void
  onDrop: (item: Dropped) => void
}) {
  const drop = useDropTarget(accepts, onDrop)
  return (
    <button
      type="button"
      aria-current={selected ? "page" : undefined}
      onClick={onSelect}
      {...drop.handlers}
      className={cn(
        rowClass,
        selected && selectedClass,
        drop.over && overClass
      )}
    >
      <Icon className="size-4 shrink-0 text-subtle" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="text-xs text-subtle tabular-nums">{count}</span>
    </button>
  )
}

export type FolderActions = {
  onNewChild: (folder: PromptFolderDto) => void
  onRename: (folder: PromptFolderDto) => void
  onMove: (folder: PromptFolderDto) => void
  onDelete: (folder: PromptFolderDto) => void
}

function Row({
  folder,
  count,
  selected,
  hasChildren,
  collapsed,
  onToggle,
  onSelect,
  onDrop,
  onNewChild,
  onRename,
  onMove,
  onDelete,
}: {
  folder: FolderRow
  count: number
  selected: boolean
  hasChildren: boolean
  collapsed: boolean
  onToggle: () => void
  onSelect: () => void
  onDrop: (item: Dropped) => void
} & FolderActions) {
  const drop = useDropTarget([PROMPT_DRAG, FOLDER_DRAG], onDrop)
  return (
    <li>
      <ItemMenu
        label={`${folder.name} folder options`}
        buttonClassName="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 [@media(hover:none)]:opacity-100"
        trigger={
          <div
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData(FOLDER_DRAG, folder.id)
              event.dataTransfer.effectAllowed = "move"
            }}
            {...drop.handlers}
            style={{ paddingLeft: folder.depth * 16 }}
            className={cn(
              "group flex items-center rounded-lg pr-0.5 hover:bg-white/[0.04]",
              selected && selectedClass,
              drop.over && overClass
            )}
          />
        }
        actions={
          <>
            {folder.depth < FOLDER_MAX_DEPTH - 1 ? (
              <DropdownMenuItem onClick={() => onNewChild(folder)}>
                <FolderPlusIcon />
                New subfolder
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onClick={() => onRename(folder)}>
              <PencilIcon />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onMove(folder)}>
              <FolderInputIcon />
              Move to…
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDelete(folder)}
            >
              <Trash2Icon />
              Delete folder
            </DropdownMenuItem>
          </>
        }
      >
        {hasChildren ? (
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${folder.name}`}
            onClick={onToggle}
            className="flex size-6 shrink-0 items-center justify-center rounded-md text-subtle hover:text-foreground"
          >
            <ChevronRightIcon
              className={cn("size-3.5", !collapsed && "rotate-90")}
            />
          </button>
        ) : (
          <span className="w-6 shrink-0" />
        )}
        <button
          type="button"
          aria-current={selected ? "page" : undefined}
          onClick={onSelect}
          className={cn(
            "flex h-9 min-w-0 flex-1 items-center gap-2 text-left text-sm text-text-muted hover:text-foreground md:h-8",
            selected && "text-foreground"
          )}
        >
          <FolderIcon className="size-4 shrink-0 text-subtle" />
          <span className="min-w-0 flex-1 truncate">{folder.name}</span>
          <span className="text-xs text-subtle tabular-nums">{count}</span>
        </button>
      </ItemMenu>
    </li>
  )
}

/** The library's own navigation: All, Unfiled and the folder tree. */
export function FolderPanel({
  rows,
  selected,
  totalCount,
  unfiledCount,
  countOf,
  onSelect,
  onNewFolder,
  onDrop,
  ...actions
}: {
  rows: FolderRow[]
  /** "all", "unfiled" or a folder id. */
  selected: string
  totalCount: number
  unfiledCount: number
  countOf: (folderId: string) => number
  onSelect: (selection: string) => void
  onNewFolder: () => void
  onDrop: (item: Dropped, folderId: string | null) => void
} & FolderActions) {
  const [collapsed, setCollapsed] = useState(() => new Set<string>())
  const hidden = new Set<string>()
  for (const id of collapsed)
    for (const child of folderSubtreeIds(rows, id))
      if (child !== id) hidden.add(child)

  return (
    <nav aria-label="Prompt folders" className="space-y-1">
      <SpecialRow
        label="All prompts"
        icon={LayersIcon}
        count={totalCount}
        selected={selected === "all"}
        // Dropping a folder here moves it back to the top level.
        accepts={[FOLDER_DRAG]}
        onSelect={() => onSelect("all")}
        onDrop={(item) => onDrop(item, null)}
      />
      <SpecialRow
        label="Unfiled"
        icon={InboxIcon}
        count={unfiledCount}
        selected={selected === "unfiled"}
        accepts={[PROMPT_DRAG]}
        onSelect={() => onSelect("unfiled")}
        onDrop={(item) => onDrop(item, null)}
      />
      {rows.length ? (
        <ul className="space-y-0.5 border-t border-border pt-2">
          {rows
            .filter((folder) => !hidden.has(folder.id))
            .map((folder) => (
              <Row
                key={folder.id}
                folder={folder}
                count={countOf(folder.id)}
                selected={selected === folder.id}
                hasChildren={rows.some((r) => r.parentId === folder.id)}
                collapsed={collapsed.has(folder.id)}
                onToggle={() =>
                  setCollapsed((current) => {
                    const next = new Set(current)
                    if (!next.delete(folder.id)) next.add(folder.id)
                    return next
                  })
                }
                onSelect={() => onSelect(folder.id)}
                onDrop={(item) => onDrop(item, folder.id)}
                {...actions}
              />
            ))}
        </ul>
      ) : null}
      <button type="button" onClick={onNewFolder} className={rowClass}>
        <FolderPlusIcon className="size-4 shrink-0 text-subtle" />
        New folder
      </button>
    </nav>
  )
}

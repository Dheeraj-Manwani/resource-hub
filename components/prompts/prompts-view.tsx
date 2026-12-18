"use client"

import { FolderIcon, PlusIcon, SearchIcon, TerminalIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { QueryFeedback } from "@/components/query-feedback"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  useCreatePromptFolder,
  useDeletePromptFolder,
  usePromptFolders,
  useUpdatePromptFolder,
} from "@/hooks/queries/prompt-folders"
import { useProjectTree } from "@/hooks/queries/projects"
import { usePrompts, useUpdatePrompt } from "@/hooks/queries/prompts"
import type { PromptDto } from "@/lib/prompts/dto"
import {
  canPlaceFolder,
  flattenFolders,
  folderPath,
  folderSubtreeIds,
  type PromptFolderDto,
} from "@/lib/prompts/folders"

import { FolderNameDialog, MoveDialog } from "./folder-dialogs"
import { FolderPanel, PROMPT_DRAG, type Dropped } from "./folder-panel"
import { PromptCard } from "./prompt-card"
import { usePromptEditor } from "./use-prompt-editor"

type NameState = React.ComponentProps<typeof FolderNameDialog>["state"]
type MoveState = React.ComponentProps<typeof MoveDialog>["state"]

/** Changes the query string without a server round trip; `useSearchParams`
 * stays in step with the History API. */
function setUrlParam(name: string, value: string | null, push = false) {
  const url = new URL(window.location.href)
  if (value === null) url.searchParams.delete(name)
  else url.searchParams.set(name, value)
  window.history[push ? "pushState" : "replaceState"](null, "", url)
}

/** The prompt library: every prompt, organised in folders of its own. The list
 * loads once; browsing, searching and copying stay in the browser. */
export function PromptsView() {
  const params = useSearchParams()
  const promptsQuery = usePrompts()
  const foldersQuery = usePromptFolders()
  const { data: prompts = [] } = promptsQuery
  const { data: folders = [] } = foldersQuery
  const { data: projects = [] } = useProjectTree()
  const updatePrompt = useUpdatePrompt()
  const createFolder = useCreatePromptFolder()
  const updateFolder = useUpdatePromptFolder()
  const deleteFolder = useDeletePromptFolder()
  const [search, setSearch] = useState("")
  const [naming, setNaming] = useState<NameState>(null)
  const [moving, setMoving] = useState<MoveState>(null)
  const [removing, setRemoving] = useState<PromptFolderDto | null>(null)
  const [showFolders, setShowFolders] = useState(false)

  const requested = params.get("folder")
  const selected =
    requested === "unfiled" || folders.some((f) => f.id === requested)
      ? requested!
      : "all"
  const current = folders.find((f) => f.id === selected) ?? null
  const rows = useMemo(() => flattenFolders(folders), [folders])
  const known = useMemo(() => new Set(folders.map((f) => f.id)), [folders])
  const isUnfiled = (p: PromptDto) => !p.folderId || !known.has(p.folderId)

  const linkedId = params.get("prompt")
  const editor = usePromptEditor({
    folderId: current?.id ?? null,
    deleteDescription:
      "It moves to Trash. You can restore it from there later.",
    linked: prompts.find((p) => p.id === linkedId),
    onLinkedClose: () => setUrlParam("prompt", null),
  })

  // A folder holds its subfolders' prompts too, so the list matches its count.
  const inFolder = (id: string) => {
    const ids = folderSubtreeIds(folders, id)
    return prompts.filter((p) => p.folderId && ids.has(p.folderId))
  }
  const scoped =
    selected === "all"
      ? prompts
      : selected === "unfiled"
        ? prompts.filter(isUnfiled)
        : inFolder(selected)
  const needle = search.trim().toLowerCase()
  const shown = needle
    ? scoped.filter((p) =>
        `${p.title}\n${p.body}`.toLowerCase().includes(needle)
      )
    : scoped

  function select(selection: string) {
    setUrlParam("folder", selection === "all" ? null : selection, true)
    setShowFolders(false)
  }

  function movePrompt(id: string, folderId: string | null) {
    const prompt = prompts.find((p) => p.id === id)
    if (!prompt || prompt.folderId === folderId) return
    updatePrompt.mutate({ id, patch: { folderId } })
  }

  function moveFolder(id: string, parentId: string | null) {
    const folder = folders.find((f) => f.id === id)
    if (!folder || folder.parentId === parentId || id === parentId) return
    if (canPlaceFolder(folders, id, parentId))
      updateFolder.mutate({ id, patch: { parentId } })
  }

  function onDrop(item: Dropped, folderId: string | null) {
    if (item.kind === "prompt") movePrompt(item.id, folderId)
    else moveFolder(item.id, folderId)
  }

  function newFolder(parent: PromptFolderDto | null) {
    setNaming({
      title: parent ? `New folder in “${parent.name}”` : "New folder",
      initial: "",
      submitLabel: "Create",
      onSubmit: (name) =>
        createFolder.mutate({
          clientId: crypto.randomUUID(),
          name,
          parentId: parent?.id ?? null,
        }),
    })
  }

  /** "Folder / Subfolder · Project", leaving out what the view already says. */
  function location(prompt: PromptDto) {
    const folder =
      prompt.folderId === current?.id
        ? ""
        : folderPath(folders, prompt.folderId)
            .map((f) => f.name)
            .join(" / ")
    const project = projects.find((p) => p.id === prompt.projectId)?.name
    return [folder, project].filter(Boolean).join(" · ")
  }

  const path = folderPath(folders, current?.id ?? null)
  const heading =
    selected === "unfiled"
      ? "Unfiled"
      : path.length
        ? path.map((f) => f.name).join(" / ")
        : "All prompts"
  const loading = promptsQuery.isPending || foldersQuery.isPending

  return (
    <>
      <PageHeader
        title="Prompts"
        description="Your prompt library, organised your way."
        actions={
          <Button onClick={editor.openCreate}>
            <PlusIcon />
            New prompt
          </Button>
        }
      />
      <QueryFeedback query={promptsQuery} label="prompts" loading={false} />
      <QueryFeedback query={foldersQuery} label="folders" loading={false} />

      <div className="grid items-start gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="min-w-0">
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start md:hidden"
            aria-expanded={showFolders}
            onClick={() => setShowFolders(!showFolders)}
          >
            <FolderIcon />
            <span className="truncate">{heading}</span>
          </Button>
          <div className={showFolders ? "mt-2" : "hidden md:block"}>
            <FolderPanel
              rows={rows}
              selected={selected}
              totalCount={prompts.length}
              unfiledCount={prompts.filter(isUnfiled).length}
              countOf={(id) => inFolder(id).length}
              onSelect={select}
              onDrop={onDrop}
              onNewFolder={() => newFolder(null)}
              onNewChild={newFolder}
              onRename={(folder) =>
                setNaming({
                  title: "Rename folder",
                  initial: folder.name,
                  submitLabel: "Save",
                  onSubmit: (name) => {
                    if (name !== folder.name)
                      updateFolder.mutate({ id: folder.id, patch: { name } })
                  },
                })
              }
              onMove={(folder) =>
                setMoving({
                  title: `Move “${folder.name}”`,
                  rootLabel: "Top level",
                  current: folder.parentId,
                  allowed: (id) => canPlaceFolder(folders, folder.id, id),
                  onPick: (id) => moveFolder(folder.id, id),
                })
              }
              onDelete={setRemoving}
            />
          </div>
        </div>

        <section aria-label={heading} className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="min-w-0 flex-1 truncate text-base font-medium">
              {heading}
            </h2>
            <div className="relative w-full sm:w-64">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle"
              />
              <Input
                aria-label="Search prompts"
                placeholder="Search prompts…"
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-44 rounded-2xl" />
              ))}
            </div>
          ) : promptsQuery.isError &&
            !promptsQuery.data ? null : !scoped.length ? (
            <EmptyState
              icon={TerminalIcon}
              title={prompts.length ? "Nothing in here yet" : "No prompts yet"}
              description={
                <>
                  Copy a prompt anywhere, press <kbd>Ctrl</kbd>+<kbd>V</kbd>{" "}
                  here, then <kbd>Enter</kbd>.
                </>
              }
            >
              <Button size="sm" onClick={editor.openCreate}>
                <PlusIcon />
                New prompt
              </Button>
            </EmptyState>
          ) : !shown.length ? (
            <p className="py-10 text-center text-sm text-text-muted">
              No prompts match “{search.trim()}”.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((prompt) => (
                <PromptCard
                  key={prompt.id}
                  prompt={prompt}
                  location={location(prompt)}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(PROMPT_DRAG, prompt.id)
                    event.dataTransfer.effectAllowed = "move"
                  }}
                  onMove={() =>
                    setMoving({
                      title: `Move “${prompt.title}”`,
                      rootLabel: "No folder",
                      current: isUnfiled(prompt) ? null : prompt.folderId,
                      allowed: () => true,
                      onPick: (id) => movePrompt(prompt.id, id),
                    })
                  }
                  onEdit={() => editor.openEdit(prompt)}
                  onFill={() => editor.openFill(prompt)}
                  onDelete={() => editor.askDelete(prompt)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {editor.dialogs}
      <FolderNameDialog state={naming} onClose={() => setNaming(null)} />
      <MoveDialog state={moving} rows={rows} onClose={() => setMoving(null)} />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Delete folder "${removing?.name ?? ""}"?`}
        description={`Only the folder is deleted. Its prompts and subfolders move to ${
          folders.find((f) => f.id === removing?.parentId)?.name ??
          "the top level"
        }.`}
        confirmLabel="Delete folder"
        onConfirm={async () => {
          if (!removing) return
          if (selected === removing.id) select(removing.parentId ?? "all")
          await deleteFolder.mutateAsync(removing)
        }}
      />
    </>
  )
}

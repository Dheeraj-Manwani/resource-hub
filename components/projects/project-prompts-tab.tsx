"use client"

import { PlusIcon, SearchIcon, TerminalIcon } from "lucide-react"
import { useMemo, useState } from "react"

import { EmptyState } from "@/components/empty-state"
import { PromptCard } from "@/components/prompts/prompt-card"
import { usePromptEditor } from "@/components/prompts/use-prompt-editor"
import { QueryFeedback } from "@/components/query-feedback"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { usePrompts } from "@/hooks/queries/prompts"

import { AddExistingPromptsDialog } from "./add-existing-prompts-dialog"
import { ProjectScopeFilter } from "./project-tab-toolbar"

/** Project page's "Prompts" tab. Copy and search run in the browser; the
 * server is only involved to load the list, create, save an edit, or delete. */
export function ProjectPromptsTab({
  projectId,
  includeDescendants,
  onIncludeDescendantsChange,
}: {
  projectId: string
  includeDescendants: boolean
  onIncludeDescendantsChange: (include: boolean) => void
}) {
  const query = usePrompts({ projectId, includeDescendants })
  const { data: prompts = [], isPending } = query
  const editor = usePromptEditor({
    projectId,
    deleteDescription:
      "It moves to Trash and disappears from your prompt library too. You can restore it later.",
  })
  const [search, setSearch] = useState("")
  const [adding, setAdding] = useState(false)

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return needle
      ? prompts.filter((p) =>
          `${p.title}\n${p.body}`.toLowerCase().includes(needle)
        )
      : prompts
  }, [prompts, search])

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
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
        <ProjectScopeFilter
          includeDescendants={includeDescendants}
          onIncludeDescendantsChange={onIncludeDescendantsChange}
        />
        <Button
          size="sm"
          variant="outline"
          className="ml-auto"
          onClick={() => setAdding(true)}
        >
          Add existing
        </Button>
        <Button size="sm" onClick={editor.openCreate}>
          <PlusIcon />
          New prompt
        </Button>
      </div>

      <QueryFeedback query={query} label="prompts" loading={false} />
      {isPending ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : query.isError && !query.data ? null : prompts.length === 0 ? (
        <EmptyState
          icon={TerminalIcon}
          title="No prompts yet"
          description={
            <>
              Copy a prompt anywhere, press <kbd>Ctrl</kbd>+<kbd>V</kbd> on this
              tab, then <kbd>Enter</kbd>.
            </>
          }
        >
          <Button size="sm" onClick={editor.openCreate}>
            <PlusIcon />
            New prompt
          </Button>
        </EmptyState>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-text-muted">
          No prompts match “{search.trim()}”.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((prompt) => (
            <PromptCard
              key={prompt.id}
              prompt={prompt}
              onEdit={() => editor.openEdit(prompt)}
              onFill={() => editor.openFill(prompt)}
              onDelete={() => editor.askDelete(prompt)}
            />
          ))}
        </div>
      )}

      {editor.dialogs}
      <AddExistingPromptsDialog
        projectId={projectId}
        open={adding}
        onOpenChange={setAdding}
      />
    </div>
  )
}

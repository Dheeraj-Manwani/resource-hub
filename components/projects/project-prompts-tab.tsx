"use client"

import { PlusIcon, SearchIcon, TerminalIcon } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { EmptyState } from "@/components/empty-state"
import { PromptCard } from "@/components/prompts/prompt-card"
import {
  PromptDialog,
  type PromptDialogState,
} from "@/components/prompts/prompt-dialog"
import { PromptFillDialog } from "@/components/prompts/prompt-fill-dialog"
import { QueryFeedback } from "@/components/query-feedback"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  useCreatePrompt,
  useDeletePrompt,
  usePrompts,
  useUpdatePrompt,
} from "@/hooks/queries/prompts"
import type { PromptDto } from "@/lib/prompts/dto"

import { ProjectScopeFilter } from "./project-tab-toolbar"

const EDITABLE =
  "input,textarea,select,[contenteditable]:not([contenteditable=false])"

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
  const create = useCreatePrompt()
  const update = useUpdatePrompt()
  const remove = useDeletePrompt()
  const [dialog, setDialog] = useState<PromptDialogState>(null)
  const [deleting, setDeleting] = useState<PromptDto | null>(null)
  const [filling, setFilling] = useState<PromptDto | null>(null)
  const [search, setSearch] = useState("")

  // Ctrl+V anywhere on the tab (outside a field or dialog) opens the New prompt
  // modal with the clipboard text already in it. Nothing is saved until Create.
  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      if ((event.target as HTMLElement | null)?.closest(EDITABLE)) return
      if (document.querySelector('[role="dialog"]')) return
      const text = event.clipboardData?.getData("text/plain")
      if (!text?.trim()) return
      event.preventDefault()
      setDialog({ mode: "create", body: text })
    }
    document.addEventListener("paste", onPaste)
    return () => document.removeEventListener("paste", onPaste)
  }, [])

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return needle
      ? prompts.filter((p) =>
          `${p.title}\n${p.body}`.toLowerCase().includes(needle)
        )
      : prompts
  }, [prompts, search])

  function handleSubmit(
    state: NonNullable<PromptDialogState>,
    value: { title: string; body: string }
  ) {
    setDialog(null)
    if (state.mode === "create") {
      create.mutate({
        clientId: crypto.randomUUID(),
        projectId,
        title: value.title,
        body: value.body,
      })
      return
    }
    // Saving with no changes sends nothing.
    const { prompt } = state
    if (value.body === prompt.body && value.title.trim() === prompt.title)
      return
    update.mutate({
      id: prompt.id,
      projectId: prompt.projectId,
      title: value.title,
      body: value.body,
    })
  }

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
          className="ml-auto"
          onClick={() => setDialog({ mode: "create", body: "" })}
        >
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
          <Button
            size="sm"
            onClick={() => setDialog({ mode: "create", body: "" })}
          >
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
              onEdit={() => setDialog({ mode: "edit", prompt })}
              onFill={() => setFilling(prompt)}
              onDelete={() => setDeleting(prompt)}
            />
          ))}
        </div>
      )}

      <PromptDialog
        state={dialog}
        onClose={() => setDialog(null)}
        onSubmit={handleSubmit}
        onDelete={(prompt) => {
          setDialog(null)
          setDeleting(prompt)
        }}
      />

      <PromptFillDialog prompt={filling} onClose={() => setFilling(null)} />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete "${deleting?.title ?? ""}"?`}
        description="This prompt will move to Trash. You can restore it later."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!deleting) return
          await remove.mutateAsync({
            id: deleting.id,
            projectId: deleting.projectId,
          })
        }}
      />
    </div>
  )
}

"use client"

import { SearchIcon } from "lucide-react"
import { useState } from "react"

import { QueryFeedback } from "@/components/query-feedback"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useProjectTree } from "@/hooks/queries/projects"
import { usePrompts, useUpdatePrompt } from "@/hooks/queries/prompts"

function AddForm({
  projectId,
  onClose,
}: {
  projectId: string
  onClose: () => void
}) {
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState(() => new Set<string>())
  const query = usePrompts()
  const { data: prompts = [], isPending } = query
  const { data: projects = [] } = useProjectTree()
  const update = useUpdatePrompt()

  const candidates = prompts.filter((p) => p.projectId !== projectId)
  const needle = search.trim().toLowerCase()
  const shown = needle
    ? candidates.filter((p) => p.title.toLowerCase().includes(needle))
    : candidates

  function submit() {
    // Each one shows up at once; a failure rolls back and reports itself.
    for (const id of selected) update.mutate({ id, patch: { projectId } })
    onClose()
  }

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Add existing prompts</DialogTitle>
        <DialogDescription>
          A prompt belongs to one project at a time, so adding one from another
          project moves it here. Its folder doesn&apos;t change.
        </DialogDescription>
      </DialogHeader>

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-subtle" />
        <Input
          aria-label="Filter prompts by title"
          placeholder="Filter by title…"
          className="pl-8"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="max-h-80 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
        <QueryFeedback query={query} label="prompts" loading={false} />
        {shown.map((prompt) => {
          const from = projects.find((p) => p.id === prompt.projectId)?.name
          return (
            <label
              key={prompt.id}
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm hover:bg-white/[0.04]"
            >
              <Checkbox
                checked={selected.has(prompt.id)}
                onCheckedChange={() =>
                  setSelected((current) => {
                    const next = new Set(current)
                    if (!next.delete(prompt.id)) next.add(prompt.id)
                    return next
                  })
                }
              />
              <span className="min-w-0 flex-1 truncate">{prompt.title}</span>
              {from ? (
                <span className="max-w-32 truncate text-xs text-subtle">
                  in {from}
                </span>
              ) : null}
            </label>
          )
        })}
        {!shown.length && !isPending && !query.isError ? (
          <p className="py-8 text-center text-sm text-subtle">
            {candidates.length ? "No matches" : "Nothing left to add"}
          </p>
        ) : null}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!selected.size} onClick={submit}>
          {`Add ${selected.size || ""}`}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

/** Files prompts from the library under this project. */
export function AddExistingPromptsDialog({
  projectId,
  open,
  onOpenChange,
}: {
  projectId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <AddForm projectId={projectId} onClose={() => onOpenChange(false)} />
      ) : null}
    </Dialog>
  )
}

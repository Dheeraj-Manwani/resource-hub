"use client"

import { CheckIcon, FolderIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { FOLDER_NAME_MAX, type FolderRow } from "@/lib/prompts/folders"
import { cn } from "@/lib/utils"

function NameForm({
  title,
  initial,
  submitLabel,
  onClose,
  onSubmit,
}: {
  title: string
  initial: string
  submitLabel: string
  onClose: () => void
  onSubmit: (name: string) => void
}) {
  const [name, setName] = useState(initial)
  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    onSubmit(name.trim())
    onClose()
  }
  return (
    <DialogContent className="sm:max-w-sm">
      <form onSubmit={submit} className="space-y-4">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <Input
          autoFocus
          aria-label="Folder name"
          placeholder="Folder name"
          maxLength={FOLDER_NAME_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!name.trim()}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}

/** Create or rename a folder; `state` is null while closed. */
export function FolderNameDialog({
  state,
  onClose,
}: {
  state: {
    title: string
    initial: string
    submitLabel: string
    onSubmit: (name: string) => void
  } | null
  onClose: () => void
}) {
  return (
    <Dialog open={!!state} onOpenChange={(open) => !open && onClose()}>
      {state ? <NameForm {...state} onClose={onClose} /> : null}
    </Dialog>
  )
}

/** Pick a destination for a prompt or folder. `rootLabel` is the "no folder"
 * choice; destinations `allowed` rejects are shown disabled. */
export function MoveDialog({
  state,
  rows,
  onClose,
}: {
  state: {
    title: string
    rootLabel: string
    current: string | null
    allowed: (folderId: string | null) => boolean
    onPick: (folderId: string | null) => void
  } | null
  rows: FolderRow[]
  onClose: () => void
}) {
  return (
    <Dialog open={!!state} onOpenChange={(open) => !open && onClose()}>
      {state ? (
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{state.title}</DialogTitle>
            <DialogDescription>Choose where it should live.</DialogDescription>
          </DialogHeader>
          <ul className="max-h-[50vh] space-y-0.5 overflow-y-auto">
            {[{ id: null, name: state.rootLabel, depth: 0 }, ...rows].map(
              (row) => (
                <li key={row.id ?? "root"}>
                  <button
                    type="button"
                    disabled={
                      row.id === state.current || !state.allowed(row.id)
                    }
                    onClick={() => {
                      state.onPick(row.id)
                      onClose()
                    }}
                    style={{ paddingLeft: row.depth * 16 + 8 }}
                    className={cn(
                      "flex h-9 w-full items-center gap-2 rounded-md pr-2 text-left text-sm hover:bg-white/[0.06] disabled:pointer-events-none disabled:opacity-40",
                      row.id === state.current && "bg-accent"
                    )}
                  >
                    <FolderIcon className="size-3.5 shrink-0 text-subtle" />
                    <span className="min-w-0 flex-1 truncate">{row.name}</span>
                    {row.id === state.current ? (
                      <CheckIcon className="size-3.5" />
                    ) : null}
                  </button>
                </li>
              )
            )}
          </ul>
        </DialogContent>
      ) : null}
    </Dialog>
  )
}

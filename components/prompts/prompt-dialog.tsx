"use client"

import { CopyIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "react-hot-toast"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  PROMPT_BODY_MAX,
  PROMPT_TITLE_MAX,
  type PromptDto,
} from "@/lib/prompts/dto"
import { cn } from "@/lib/utils"

import { copyText } from "./copy-text"
import { LocationFields } from "./location-fields"

export type PromptDialogState =
  | {
      mode: "create"
      body: string
      folderId: string | null
      projectId: string | null
    }
  | { mode: "edit"; prompt: PromptDto }
  | null

export type PromptSubmit = {
  title: string
  body: string
  folderId: string | null
  projectId: string | null
}

function PromptForm({
  state,
  onClose,
  onSubmit,
  onDelete,
}: {
  state: NonNullable<PromptDialogState>
  onClose: () => void
  onSubmit: (value: PromptSubmit) => void
  onDelete: (prompt: PromptDto) => void
}) {
  const editing = state.mode === "edit"
  const [title, setTitle] = useState(editing ? state.prompt.title : "")
  const [body, setBody] = useState(editing ? state.prompt.body : state.body)
  const initial = editing ? state.prompt : state
  const [folderId, setFolderId] = useState(initial.folderId)
  const [projectId, setProjectId] = useState(initial.projectId)
  const empty = !body.trim()
  const tooLong = body.length > PROMPT_BODY_MAX

  function submit() {
    if (empty || tooLong) return
    onSubmit({ title, body, folderId, projectId })
  }

  // Enter creates (Shift+Enter is a new line). While editing, Enter in the body
  // must stay a newline, so only the title field submits.
  function onKeyDown(event: React.KeyboardEvent, inBody: boolean) {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return
    if (inBody && editing) return
    event.preventDefault()
    submit()
  }

  return (
    <DialogContent className="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>{editing ? "Edit prompt" : "New prompt"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-2">
        <Input
          autoFocus
          aria-label="Title"
          placeholder="Title (optional — defaults to the first line)"
          maxLength={PROMPT_TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => onKeyDown(e, false)}
        />
        <Textarea
          aria-label="Prompt text"
          placeholder="Paste or type your prompt…"
          className="max-h-[50vh] min-h-48 resize-none overflow-auto font-mono text-sm"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => onKeyDown(e, true)}
        />
        <LocationFields
          folderId={folderId}
          projectId={projectId}
          onFolderChange={setFolderId}
          onProjectChange={setProjectId}
        />
        <p className={cn("text-xs text-subtle", tooLong && "text-destructive")}>
          {body.length.toLocaleString()} / {PROMPT_BODY_MAX.toLocaleString()}{" "}
          characters
          {!editing ? " · Enter to create · Shift+Enter for a new line" : ""}
        </p>
      </div>
      <DialogFooter>
        {editing ? (
          <>
            <Button
              variant="destructive"
              className="sm:mr-auto"
              onClick={() => onDelete(state.prompt)}
            >
              <Trash2Icon />
              Delete
            </Button>
            <Button
              variant="outline"
              disabled={empty}
              onClick={async () =>
                (await copyText(body))
                  ? toast.success("Copied")
                  : toast.error("Couldn't copy to the clipboard")
              }
            >
              <CopyIcon />
              Copy
            </Button>
          </>
        ) : null}
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={empty || tooLong} onClick={submit}>
          {editing ? "Save" : "Create"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

/** One modal for both flows. It closes immediately on submit — the card is
 * created or updated optimistically while the single request runs. */
export function PromptDialog({
  state,
  onClose,
  onSubmit,
  onDelete,
}: {
  state: PromptDialogState
  onClose: () => void
  onSubmit: (state: NonNullable<PromptDialogState>, value: PromptSubmit) => void
  onDelete: (prompt: PromptDto) => void
}) {
  return (
    <Dialog open={!!state} onOpenChange={(open) => !open && onClose()}>
      {state ? (
        <PromptForm
          // A new paste while closed always starts from a fresh form.
          key={state.mode === "edit" ? state.prompt.id : "create"}
          state={state}
          onClose={onClose}
          onSubmit={(value) => onSubmit(state, value)}
          onDelete={onDelete}
        />
      ) : null}
    </Dialog>
  )
}

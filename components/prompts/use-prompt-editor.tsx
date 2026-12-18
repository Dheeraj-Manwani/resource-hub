"use client"

import { useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import {
  useCreatePrompt,
  useDeletePrompt,
  useUpdatePrompt,
  type PromptPatch,
} from "@/hooks/queries/prompts"
import type { PromptDto } from "@/lib/prompts/dto"

import {
  PromptDialog,
  type PromptDialogState,
  type PromptSubmit,
} from "./prompt-dialog"
import { PromptFillDialog } from "./prompt-fill-dialog"

const EDITABLE =
  "input,textarea,select,[contenteditable]:not([contenteditable=false])"

/** Only what actually changed, so saving with no changes sends nothing. */
function changes(prompt: PromptDto, value: PromptSubmit): PromptPatch {
  const patch: PromptPatch = {}
  if (value.body !== prompt.body) patch.body = value.body
  if (value.title.trim() !== prompt.title) patch.title = value.title
  if (value.folderId !== prompt.folderId) patch.folderId = value.folderId
  if (value.projectId !== prompt.projectId) patch.projectId = value.projectId
  return patch
}

/** Everything the two prompt views share: the create/edit, fill-in and delete
 * dialogs, and Ctrl+V anywhere on the view (outside a field or dialog) opening
 * New prompt with the clipboard text already in it. */
export function usePromptEditor({
  folderId = null,
  projectId = null,
  deleteDescription,
  linked,
  onLinkedClose,
}: {
  /** Where a new prompt is filed unless the user picks otherwise. */
  folderId?: string | null
  projectId?: string | null
  deleteDescription: string
  /** A prompt opened from a link (search result); shown in the editor. */
  linked?: PromptDto
  onLinkedClose?: () => void
}) {
  const create = useCreatePrompt()
  const update = useUpdatePrompt()
  const remove = useDeletePrompt()
  const [dialog, setDialog] = useState<PromptDialogState>(null)
  const [deleting, setDeleting] = useState<PromptDto | null>(null)
  const [filling, setFilling] = useState<PromptDto | null>(null)

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      if ((event.target as HTMLElement | null)?.closest(EDITABLE)) return
      if (document.querySelector('[role="dialog"]')) return
      const text = event.clipboardData?.getData("text/plain")
      if (!text?.trim()) return
      event.preventDefault()
      setDialog({ mode: "create", body: text, folderId, projectId })
    }
    document.addEventListener("paste", onPaste)
    return () => document.removeEventListener("paste", onPaste)
  }, [folderId, projectId])

  const state: PromptDialogState =
    dialog ?? (linked ? { mode: "edit", prompt: linked } : null)

  function close() {
    setDialog(null)
    if (linked) onLinkedClose?.()
  }

  function submit(
    current: NonNullable<PromptDialogState>,
    value: PromptSubmit
  ) {
    close()
    if (current.mode === "create") {
      create.mutate({ clientId: crypto.randomUUID(), ...value })
      return
    }
    const patch = changes(current.prompt, value)
    if (Object.keys(patch).length)
      update.mutate({ id: current.prompt.id, patch })
  }

  return {
    openCreate: () =>
      setDialog({ mode: "create", body: "", folderId, projectId }),
    openEdit: (prompt: PromptDto) => setDialog({ mode: "edit", prompt }),
    openFill: setFilling,
    askDelete: setDeleting,
    dialogs: (
      <>
        <PromptDialog
          state={state}
          onClose={close}
          onSubmit={submit}
          onDelete={(prompt) => {
            close()
            setDeleting(prompt)
          }}
        />
        <PromptFillDialog prompt={filling} onClose={() => setFilling(null)} />
        <ConfirmDialog
          open={!!deleting}
          onOpenChange={(open) => !open && setDeleting(null)}
          title={`Delete "${deleting?.title ?? ""}"?`}
          description={deleteDescription}
          confirmLabel="Delete"
          onConfirm={async () => {
            if (deleting) await remove.mutateAsync({ id: deleting.id })
          }}
        />
      </>
    ),
  }
}

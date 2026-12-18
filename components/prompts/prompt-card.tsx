"use client"

import {
  CheckIcon,
  CopyIcon,
  FolderInputIcon,
  PencilIcon,
  TextCursorInputIcon,
  Trash2Icon,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "react-hot-toast"

import { Button } from "@/components/ui/button"
import { formatRelative } from "@/lib/format"
import type { PromptDto } from "@/lib/prompts/dto"
import { cn } from "@/lib/utils"

import { copyText } from "./copy-text"

const PREVIEW_CHARS = 400

/** Clicking anywhere on the card copies it. Copy is purely client-side: it
 * writes to the clipboard and records nothing. Edit, Fill in & copy and Delete
 * are the only ways into a dialog, so a stray click never opens one. */
export function PromptCard({
  prompt,
  onEdit,
  onFill,
  onDelete,
  onMove,
  onDragStart,
  location,
}: {
  prompt: PromptDto
  onEdit: () => void
  /** Opens the throwaway "Fill in & copy" editor; saves nothing. */
  onFill: () => void
  onDelete: () => void
  /** The library offers moving between folders, by button or by dragging. */
  onMove?: () => void
  onDragStart?: (event: React.DragEvent) => void
  /** Where the prompt is filed, when that isn't obvious from the view. */
  location?: string
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )

  async function copy() {
    if (!(await copyText(prompt.body))) {
      toast.error("Couldn't copy. Your browser blocked clipboard access.")
      return
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1500)
  }

  function onCardClick(event: React.MouseEvent) {
    // Let text selection, and the card's own buttons, behave normally.
    if ((event.target as HTMLElement).closest("button")) return
    if (window.getSelection()?.toString()) return
    void copy()
  }

  return (
    <div
      onClick={onCardClick}
      draggable={!!onDragStart}
      onDragStart={onDragStart}
      className={cn(
        "group relative flex h-44 min-w-0 cursor-pointer flex-col gap-2 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-raised",
        copied &&
          "border-emerald-400/60 bg-emerald-400/5 hover:border-emerald-400/60 hover:bg-emerald-400/5"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <h3
          title={prompt.title}
          className="min-w-0 flex-1 truncate text-[15px] leading-5 font-medium text-foreground"
        >
          {prompt.title}
        </h3>
        <div className="flex shrink-0 items-center gap-0.5 text-subtle opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Edit ${prompt.title}`}
            onClick={onEdit}
          >
            <PencilIcon />
          </Button>
          {onMove ? (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Move ${prompt.title} to folder`}
              onClick={onMove}
            >
              <FolderInputIcon />
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Delete ${prompt.title}`}
            onClick={onDelete}
          >
            <Trash2Icon />
          </Button>
        </div>
      </div>

      {location ? (
        <p className="-mt-1.5 truncate text-[11px] text-subtle">{location}</p>
      ) : null}

      <pre className="min-h-0 flex-1 overflow-hidden [mask-image:linear-gradient(#000_60%,transparent)] font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-text-muted">
        {prompt.body.slice(0, PREVIEW_CHARS)}
      </pre>

      <div className="flex items-center gap-2 text-[11px] text-subtle">
        <span className="truncate">
          Updated {formatRelative(prompt.updatedAt)}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            title="Fill in & copy"
            aria-label={`Fill in placeholders for ${prompt.title}`}
            onClick={onFill}
          >
            <TextCursorInputIcon />
          </Button>
          <Button
            size="sm"
            variant="outline"
            aria-label={`Copy ${prompt.title}`}
            onClick={() => void copy()}
            className={cn(
              "min-w-20 shrink-0 group-hover:border-brand group-hover:bg-brand group-hover:text-brand-fg dark:group-hover:bg-brand",
              copied &&
                "border-emerald-400 bg-emerald-400 text-emerald-950 group-hover:border-emerald-400 group-hover:bg-emerald-400 group-hover:text-emerald-950 dark:bg-emerald-400"
            )}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
            <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

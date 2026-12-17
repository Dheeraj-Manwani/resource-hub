"use client"

import {
  CheckIcon,
  CopyIcon,
  ChevronsRightIcon,
  RotateCcwIcon,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "react-hot-toast"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import type { PromptDto } from "@/lib/prompts/dto"
import { findPlaceholders, nextPlaceholder } from "@/lib/prompts/placeholders"

import { copyText } from "./copy-text"

function FillForm({
  prompt,
  onClose,
}: {
  prompt: PromptDto
  onClose: () => void
}) {
  // A scratch copy. It lives only in this component's state, so closing the
  // dialog discards it, and nothing here is ever sent to the server.
  const [text, setText] = useState(prompt.body)
  const [copied, setCopied] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const remaining = useMemo(() => findPlaceholders(text).length, [text])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )

  function select(from: number) {
    const el = area.current
    if (!el) return
    const match = nextPlaceholder(el.value, from)
    el.focus()
    // Typing now replaces the selected placeholder.
    if (match) el.setSelectionRange(match.start, match.end)
  }

  // Start on the first placeholder so the user can type straight away.
  useEffect(() => {
    const frame = requestAnimationFrame(() => select(0))
    return () => cancelAnimationFrame(frame)
  }, [])

  async function copy() {
    if (!(await copyText(text))) {
      toast.error("Couldn't copy. Your browser blocked clipboard access.")
      return
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1500)
    if (remaining > 0)
      toast(
        `Copied, but ${remaining} placeholder${remaining === 1 ? " is" : "s are"} still unfilled`
      )
  }

  function reset() {
    setText(prompt.body)
    requestAnimationFrame(() => select(0))
  }

  return (
    <DialogContent className="sm:max-w-2xl" initialFocus={area}>
      <DialogHeader>
        <DialogTitle>Fill in &amp; copy</DialogTitle>
        <DialogDescription>
          <span className="font-medium text-foreground">{prompt.title}</span>
          {" — "}changes here are temporary. Your saved prompt isn&apos;t
          touched.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-2">
        <Textarea
          ref={area}
          aria-label="Prompt text to fill in"
          className="max-h-[55vh] min-h-64 resize-none overflow-auto font-mono text-sm"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              void copy()
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">
          <span role="status">
            {remaining > 0
              ? `${remaining} placeholder${remaining === 1 ? "" : "s"} left`
              : findPlaceholders(prompt.body).length > 0
                ? "All placeholders filled"
                : "No placeholders found — edit freely"}
          </span>
          {remaining > 0 ? (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => select(area.current?.selectionEnd ?? 0)}
            >
              <ChevronsRightIcon />
              Next placeholder
            </Button>
          ) : null}
          <span className="ml-auto">Ctrl+Enter to copy</span>
        </div>
      </div>

      <DialogFooter>
        <Button
          variant="ghost"
          className="sm:mr-auto"
          disabled={text === prompt.body}
          onClick={reset}
        >
          <RotateCcwIcon />
          Reset
        </Button>
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button disabled={!text.trim()} onClick={() => void copy()}>
          {copied ? <CheckIcon /> : <CopyIcon />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

/** "Fill in & copy": a throwaway editor for swapping placeholder values in a
 * prompt before copying it. Purely client-side — it never saves or sends. */
export function PromptFillDialog({
  prompt,
  onClose,
}: {
  prompt: PromptDto | null
  onClose: () => void
}) {
  return (
    <Dialog open={!!prompt} onOpenChange={(open) => !open && onClose()}>
      {prompt ? (
        <FillForm key={prompt.id} prompt={prompt} onClose={onClose} />
      ) : null}
    </Dialog>
  )
}

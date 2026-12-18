"use client"

import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon } from "lucide-react"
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
import { Switch } from "@/components/ui/switch"
import { useUpdateSettings } from "@/hooks/queries/settings"
import { resolveNavLayout, type NavLayout } from "@/lib/nav-layout"
import { cn } from "@/lib/utils"

import { NAV_ITEMS, type NavItem } from "./nav-config"

const DEFAULT_ORDER = NAV_ITEMS.map((item) => item.href)

function Row({
  item,
  index,
  count,
  shown,
  onMove,
  onShownChange,
}: {
  item: NavItem
  index: number
  count: number
  shown: boolean
  onMove: (direction: -1 | 1) => void
  onShownChange: (shown: boolean) => void
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.href })
  const Icon = item.icon
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={cn(
        "relative flex items-center gap-2 rounded-lg border border-border bg-card py-1 pr-3 pl-1",
        isDragging && "z-10 opacity-60"
      )}
    >
      {/* Pointer only: the dialog keeps arrow keys to itself, so keyboard
          reordering is what the two arrow buttons are for. */}
      <span
        ref={setActivatorNodeRef}
        {...listeners}
        aria-hidden
        data-drag-handle
        className="flex size-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-subtle"
      >
        <GripVerticalIcon className="size-4" />
      </span>
      <Icon className="size-4 shrink-0 text-subtle" />
      <span className="min-w-0 flex-1 truncate text-sm">{item.label}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${item.label} up`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        <ArrowUpIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${item.label} down`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDownIcon />
      </Button>
      <span className="w-10 text-right text-xs text-subtle" aria-hidden>
        {shown ? "Menu" : "More"}
      </span>
      <Switch
        aria-label={`Show ${item.label} in the menu`}
        checked={shown}
        onCheckedChange={onShownChange}
      />
    </li>
  )
}

function CustomizeForm({
  layout,
  onClose,
}: {
  layout: NavLayout | null
  onClose: () => void
}) {
  const [draft, setDraft] = useState(() => {
    const { order, more } = resolveNavLayout(DEFAULT_ORDER, layout)
    return { order, more }
  })
  const update = useUpdateSettings()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  )

  function move(from: number, to: number) {
    setDraft((d) => ({ ...d, order: arrayMove(d.order, from, to) }))
  }

  function dragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    move(
      draft.order.indexOf(String(active.id)),
      draft.order.indexOf(String(over.id))
    )
  }

  function save() {
    const isDefault =
      !draft.more.length && draft.order.join() === DEFAULT_ORDER.join()
    // Applies straight away; a failed save rolls back and says so.
    update.mutate({ navLayout: isDefault ? null : draft })
    onClose()
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Customize menu</DialogTitle>
        <DialogDescription>
          Drag or use the arrows to reorder. Switched-off items move under More.
        </DialogDescription>
      </DialogHeader>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={dragEnd}
      >
        <SortableContext
          items={draft.order}
          strategy={verticalListSortingStrategy}
        >
          <ol
            aria-label="Menu order"
            className="max-h-[55vh] space-y-1.5 overflow-y-auto"
          >
            {draft.order.map((href, index) => (
              <Row
                key={href}
                item={NAV_ITEMS.find((item) => item.href === href)!}
                index={index}
                count={draft.order.length}
                shown={!draft.more.includes(href)}
                onMove={(direction) => move(index, index + direction)}
                onShownChange={(shown) =>
                  setDraft((d) => ({
                    ...d,
                    more: shown
                      ? d.more.filter((key) => key !== href)
                      : [...d.more, href],
                  }))
                }
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <DialogFooter>
        <Button
          variant="ghost"
          className="sm:mr-auto"
          onClick={() => setDraft({ order: DEFAULT_ORDER, more: [] })}
        >
          Reset to default
        </Button>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save}>Save</Button>
      </DialogFooter>
    </DialogContent>
  )
}

export function CustomizeMenuDialog({
  open,
  layout,
  onClose,
}: {
  open: boolean
  layout: NavLayout | null
  onClose: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {open ? <CustomizeForm layout={layout} onClose={onClose} /> : null}
    </Dialog>
  )
}

"use client"

import {
  ChevronRightIcon,
  EllipsisIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"

import { useSettings } from "@/hooks/queries/settings"
import { resolveNavLayout } from "@/lib/nav-layout"
import { cn } from "@/lib/utils"

import { CustomizeMenuDialog } from "./customize-menu-dialog"
import { NAV_ITEMS, type NavItem } from "./nav-config"
import { useShell } from "./shell-context"

const ROW =
  "group relative flex h-10 w-full items-center md:h-8 gap-3 rounded-lg px-3 text-left text-sm text-text-muted transition-colors hover:bg-white/[0.04] hover:text-foreground"

/** The main menu, arranged the way the user chose: their items in their order,
 * with the rest tucked under More. */
export function MainNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { tourOpen } = useShell()
  const { data: settings } = useSettings()
  const [open, setOpen] = useState<boolean | null>(null)
  const [customizing, setCustomizing] = useState(false)

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)
  const layout = resolveNavLayout(
    NAV_ITEMS.map((item) => item.href),
    settings?.navLayout
  )
  const itemsFor = (keys: string[]) =>
    keys.map((key) => NAV_ITEMS.find((item) => item.href === key)!)
  // Open by itself on a page that lives there, and during the tour.
  const expanded = tourOpen || (open ?? layout.more.some(isActive))

  function renderItem({ href, label, icon: Icon }: NavItem) {
    const active = isActive(href)
    return (
      <li key={href}>
        <Link
          href={href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          data-tour={`tour-nav-${href.slice(1)}`}
          className={cn(
            ROW,
            active &&
              "bg-surface-raised text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] hover:bg-surface-raised"
          )}
        >
          {active ? (
            <span
              aria-hidden
              className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-brand"
            />
          ) : null}
          <Icon
            className={cn(
              "size-4",
              active
                ? "text-foreground"
                : "text-subtle group-hover:text-text-muted"
            )}
          />
          {label}
        </Link>
      </li>
    )
  }

  return (
    <nav aria-label="Main" className="px-2 pt-2">
      <ul className="flex flex-col gap-0.5">
        {itemsFor(layout.visible).map(renderItem)}
        <li>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setOpen(!expanded)}
            className={ROW}
          >
            <EllipsisIcon className="size-4 text-subtle" />
            More
            <ChevronRightIcon
              className={cn(
                "ml-auto size-3.5 text-subtle",
                expanded && "rotate-90"
              )}
            />
          </button>
          {expanded ? (
            <ul className="mt-0.5 ml-3 flex flex-col gap-0.5 border-l border-sidebar-border pl-2">
              {itemsFor(layout.more).map(renderItem)}
              <li>
                <button
                  type="button"
                  disabled={!settings}
                  onClick={() => setCustomizing(true)}
                  className={cn(ROW, "disabled:opacity-50")}
                >
                  <SlidersHorizontalIcon className="size-4 text-subtle" />
                  Customize menu
                </button>
              </li>
            </ul>
          ) : null}
        </li>
      </ul>
      <CustomizeMenuDialog
        open={customizing}
        layout={settings?.navLayout ?? null}
        onClose={() => setCustomizing(false)}
      />
    </nav>
  )
}

"use client"

import { SettingsIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense } from "react"

import { ProjectsSidebarSection } from "@/components/projects/sidebar-tree"
import { TasksSmartFiltersSection } from "@/components/tasks/smart-filters-sidebar"
import { Logo } from "@/components/logo"
import { cn } from "@/lib/utils"

import { MainNav } from "./main-nav"
import { SyncStatus } from "./sync-status"

export function SidebarContent({
  onNavigate,
  draggable = false,
}: {
  onNavigate?: () => void
  draggable?: boolean
}) {
  const pathname = usePathname()
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex h-14 shrink-0 items-center px-4">
        <Link href="/overview" onClick={onNavigate} className="rounded-md">
          <Logo />
        </Link>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <MainNav onNavigate={onNavigate} />

        <Suspense fallback={null}>
          <TasksSmartFiltersSection />
        </Suspense>
        <ProjectsSidebarSection draggable={draggable} />
      </div>

      <div className="flex shrink-0 flex-col gap-0.5 p-2">
        <SyncStatus />
        <div className="mt-auto flex flex-col gap-0.5 border-t border-sidebar-border p-2">
          <Link
            href="/trash"
            onClick={onNavigate}
            aria-current={isActive("/trash") ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-text-muted transition-colors hover:bg-white/[0.04] hover:text-foreground md:h-8",
              isActive("/trash") && "bg-surface-raised text-foreground"
            )}
          >
            <Trash2Icon className="size-4 text-subtle" />
            Trash
          </Link>
          <Link
            href="/settings"
            onClick={onNavigate}
            aria-current={isActive("/settings") ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-text-muted transition-colors hover:bg-white/[0.04] hover:text-foreground md:h-8",
              isActive("/settings") && "bg-surface-raised text-foreground"
            )}
          >
            <SettingsIcon className="size-4 text-subtle" />
            Settings
          </Link>
        </div>
      </div>
    </div>
  )
}

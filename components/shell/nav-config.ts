import {
  CalendarDaysIcon,
  LayoutDashboardIcon,
  LibraryBigIcon,
  ListTodoIcon,
  NotebookPenIcon,
  SearchIcon,
  TagIcon,
  SproutIcon,
  TerminalIcon,
  type LucideIcon,
} from "lucide-react"

export type NavItem = { href: string; label: string; icon: LucideIcon }

export const NAV_ITEMS: NavItem[] = [
  { href: "/overview", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/resources", label: "Resources", icon: LibraryBigIcon },
  { href: "/tasks", label: "Tasks", icon: ListTodoIcon },
  { href: "/habits", label: "Habits", icon: SproutIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarDaysIcon },
  { href: "/docs", label: "Docs", icon: NotebookPenIcon },
  { href: "/prompts", label: "Prompts", icon: TerminalIcon },
  { href: "/search", label: "Search", icon: SearchIcon },
  { href: "/tags", label: "Tags", icon: TagIcon },
]

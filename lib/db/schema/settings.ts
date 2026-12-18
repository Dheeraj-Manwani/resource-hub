import {
  boolean,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import { user } from "./auth"
import type { NavLayout } from "@/lib/nav-layout"
import type { OverviewConfiguration } from "@/lib/overview/sections"

export const libraryViewEnum = pgEnum("library_view", ["grid", "list", "focus"])

export const calendarColorModeEnum = pgEnum("calendar_color_mode", [
  "project",
  "priority",
  "status",
])

export const userSettings = pgTable("user_settings", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  timezone: text().notNull().default("UTC"),
  /** 0 = Sunday, 1 = Monday */
  weekStart: smallint().notNull().default(1),
  calendarColorMode: calendarColorModeEnum().notNull().default("project"),
  libraryView: libraryViewEnum().notNull().default("grid"),
  icsToken: text().unique(),
  /** Set once the "How to use" onboarding modal has been shown or skipped,
   * so it auto-opens for a new user exactly once. */
  hasSeenOnboarding: boolean().notNull().default(false),
  /** null shows all projects; [] keeps every project under More. */
  pinnedProjectIds: jsonb().$type<string[]>(),
  /** null keeps the default main menu, with nothing under More. */
  navLayout: jsonb().$type<NavLayout>(),
  /** null keeps the original overview; saved choices follow the account. */
  overviewConfiguration: jsonb().$type<OverviewConfiguration>(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

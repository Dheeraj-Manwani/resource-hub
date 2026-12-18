import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core"

import { user } from "./auth"
import { projects } from "./projects"

/** The prompt library's own tree, independent of projects. Deleting a folder
 * moves its contents up a level (see the DAL); nothing is deleted with it. */
export const promptFolders = pgTable(
  "prompt_folders",
  {
    id: uuid().primaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    parentId: uuid().references((): AnyPgColumn => promptFolders.id, {
      onDelete: "set null",
    }),
    name: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("prompt_folders_user_idx").on(t.userId)]
)

/** A title and plain text in the user's library, optionally filed in one folder
 * and/or one project. Deliberately has no usage counters or revisions: copying
 * happens in the browser and never writes. */
export const prompts = pgTable(
  "prompts",
  {
    id: uuid().primaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // The library owns a prompt, so losing its project or folder keeps it.
    projectId: uuid().references(() => projects.id, { onDelete: "set null" }),
    folderId: uuid().references(() => promptFolders.id, {
      onDelete: "set null",
    }),
    title: text().notNull(),
    body: text().notNull(),
    deletedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("prompts_user_project_idx").on(
      t.userId,
      t.projectId,
      t.updatedAt.desc()
    ),
    index("prompts_user_folder_idx").on(t.userId, t.folderId),
  ]
)

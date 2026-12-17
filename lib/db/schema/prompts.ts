import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

import { user } from "./auth"
import { projects } from "./projects"

/** A title and plain text, filed under a project. Deliberately has no usage
 * counters or revisions: copying happens in the browser and never writes. */
export const prompts = pgTable(
  "prompts",
  {
    id: uuid().primaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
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
  ]
)

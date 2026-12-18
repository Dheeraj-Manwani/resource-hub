import { describe, expect, it } from "vitest"

import {
  canPlaceFolder,
  flattenFolders,
  folderPath,
  folderSubtreeIds,
  type PromptFolderDto,
} from "@/lib/prompts/folders"
import {
  createPromptFolderSchema,
  updatePromptSchema,
} from "@/lib/validation/prompts"

const folder = (
  id: string,
  parentId: string | null = null,
  name = id
): PromptFolderDto => ({ id, parentId, name })

// work > emails > clients, work > reports, coding
const tree = [
  folder("work"),
  folder("coding"),
  folder("reports", "work"),
  folder("emails", "work"),
  folder("clients", "emails"),
]

describe("flattenFolders", () => {
  it("orders alphabetically with children under their parent", () => {
    expect(flattenFolders(tree).map((f) => [f.id, f.depth])).toEqual([
      ["coding", 0],
      ["work", 0],
      ["emails", 1],
      ["clients", 2],
      ["reports", 1],
    ])
  })

  it("shows a folder with a missing parent at the top level", () => {
    expect(flattenFolders([folder("lost", "gone")])).toEqual([
      { ...folder("lost", "gone"), depth: 0 },
    ])
  })
})

describe("folder relations", () => {
  it("collects a folder and everything under it", () => {
    expect([...folderSubtreeIds(tree, "work")].sort()).toEqual([
      "clients",
      "emails",
      "reports",
      "work",
    ])
  })

  it("builds the path from the outermost folder", () => {
    expect(folderPath(tree, "clients").map((f) => f.id)).toEqual([
      "work",
      "emails",
      "clients",
    ])
    expect(folderPath(tree, null)).toEqual([])
  })
})

describe("canPlaceFolder", () => {
  it("allows three levels and no more", () => {
    expect(canPlaceFolder(tree, null, "reports")).toBe(true)
    expect(canPlaceFolder(tree, null, "clients")).toBe(false)
  })

  it("counts the subfolders that move with a folder", () => {
    // emails has a child, so it fits at level two but not level three.
    expect(canPlaceFolder(tree, "emails", "coding")).toBe(true)
    expect(canPlaceFolder(tree, "emails", "reports")).toBe(false)
    expect(canPlaceFolder(tree, "work", "coding")).toBe(false)
  })

  it("never puts a folder inside itself", () => {
    expect(canPlaceFolder(tree, "work", "work")).toBe(false)
    expect(canPlaceFolder(tree, "work", "clients")).toBe(false)
  })

  it("allows the top level and rejects unknown parents", () => {
    expect(canPlaceFolder(tree, "clients", null)).toBe(true)
    expect(canPlaceFolder(tree, "clients", "nope")).toBe(false)
  })
})

describe("folder and filing validation", () => {
  it("trims folder names and rejects blank ones", () => {
    expect(createPromptFolderSchema.parse({ name: "  Work " }).name).toBe(
      "Work"
    )
    expect(createPromptFolderSchema.safeParse({ name: "   " }).success).toBe(
      false
    )
  })

  it("accepts a patch that only re-files a prompt", () => {
    expect(updatePromptSchema.safeParse({ folderId: null }).success).toBe(true)
    expect(updatePromptSchema.safeParse({}).success).toBe(false)
  })
})

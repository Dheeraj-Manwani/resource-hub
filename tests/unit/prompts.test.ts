import { describe, expect, it } from "vitest"

import {
  PROMPT_BODY_MAX,
  PROMPT_TITLE_MAX,
  resolvePromptTitle,
} from "@/lib/prompts/dto"
import {
  createPromptSchema,
  listPromptsQuerySchema,
  updatePromptSchema,
} from "@/lib/validation/prompts"

const projectId = "0190a2b4-7c11-7d3e-8a55-3f0c1d2e4b6a"

describe("resolvePromptTitle", () => {
  it("keeps a typed title, trimmed", () => {
    expect(resolvePromptTitle("  Code review  ", "body")).toBe("Code review")
  })

  it("falls back to the first non-empty line when the title is blank", () => {
    expect(resolvePromptTitle("", "\n\n  Be direct.\nSecond line")).toBe(
      "Be direct."
    )
    expect(resolvePromptTitle(null, "Only line")).toBe("Only line")
    expect(resolvePromptTitle("   ", "Only line")).toBe("Only line")
  })

  it("truncates a long first line with an ellipsis", () => {
    const title = resolvePromptTitle("", "x".repeat(200))
    expect(title).toBe(`${"x".repeat(60)}…`)
  })

  it("caps a typed title at the maximum length", () => {
    expect(resolvePromptTitle("y".repeat(500), "b")).toHaveLength(
      PROMPT_TITLE_MAX
    )
  })

  it("never returns an empty title", () => {
    expect(resolvePromptTitle("", "   \n  ")).toBe("Untitled")
  })
})

describe("prompt validation", () => {
  it("accepts a create with only a project and a body", () => {
    expect(
      createPromptSchema.safeParse({ projectId, body: "Hello" }).success
    ).toBe(true)
  })

  it("rejects an empty or whitespace-only body", () => {
    expect(createPromptSchema.safeParse({ projectId, body: "" }).success).toBe(
      false
    )
    expect(
      createPromptSchema.safeParse({ projectId, body: "  \n " }).success
    ).toBe(false)
  })

  it("rejects a body over the size limit", () => {
    expect(
      createPromptSchema.safeParse({
        projectId,
        body: "a".repeat(PROMPT_BODY_MAX + 1),
      }).success
    ).toBe(false)
  })

  it("treats the project as optional, but it must be a UUID", () => {
    expect(createPromptSchema.safeParse({ body: "x" }).success).toBe(true)
    expect(
      createPromptSchema.safeParse({ projectId: "nope", body: "x" }).success
    ).toBe(false)
  })

  it("requires at least one field on update", () => {
    expect(updatePromptSchema.safeParse({}).success).toBe(false)
    expect(updatePromptSchema.safeParse({ title: "New" }).success).toBe(true)
    expect(updatePromptSchema.safeParse({ body: "   " }).success).toBe(false)
  })

  it("parses the list query's descendants flag", () => {
    expect(
      listPromptsQuerySchema.parse({ projectId, includeDescendants: "true" })
        .includeDescendants
    ).toBe(true)
    expect(listPromptsQuerySchema.parse({ projectId }).includeDescendants).toBe(
      false
    )
  })
})

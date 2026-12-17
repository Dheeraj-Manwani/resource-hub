import { describe, expect, it } from "vitest"

import { findPlaceholders, nextPlaceholder } from "@/lib/prompts/placeholders"

describe("findPlaceholders", () => {
  it("finds the common placeholder styles, in order", () => {
    const text = "Hi {{first name}}, {company} and [YOUR ROLE] about <topic>."
    expect(findPlaceholders(text).map((p) => p.text)).toEqual([
      "{{first name}}",
      "{company}",
      "[YOUR ROLE]",
      "<topic>",
    ])
  })

  it("reports exact offsets so they can be selected", () => {
    const text = "Dear {name},"
    const [match] = findPlaceholders(text)
    expect(text.slice(match.start, match.end)).toBe("{name}")
  })

  it("ignores JSON, code, citations and closing tags", () => {
    const text = [
      '{"a": 1}',
      "{ key: value }",
      "see [1] and [lower]",
      "</div>",
      "arr[0]",
      "{}",
    ].join("\n")
    expect(findPlaceholders(text)).toEqual([])
  })

  it("returns nothing for text without placeholders", () => {
    expect(findPlaceholders("Just a normal prompt.")).toEqual([])
  })

  it("is not stateful across calls", () => {
    expect(findPlaceholders("{a}")).toHaveLength(1)
    expect(findPlaceholders("{a}")).toHaveLength(1)
  })
})

describe("nextPlaceholder", () => {
  const text = "A {one} B {two} C {three}"

  it("picks the first placeholder at or after the cursor", () => {
    expect(nextPlaceholder(text, 0)?.text).toBe("{one}")
    expect(nextPlaceholder(text, 8)?.text).toBe("{two}")
    expect(nextPlaceholder(text, 2)?.text).toBe("{one}")
  })

  it("moves past a placeholder that is already selected", () => {
    const one = nextPlaceholder(text, 0)!
    expect(nextPlaceholder(text, one.end)?.text).toBe("{two}")
  })

  it("wraps to the first placeholder after the last one", () => {
    expect(nextPlaceholder(text, text.length)?.text).toBe("{one}")
  })

  it("returns null when there are none", () => {
    expect(nextPlaceholder("nothing here", 0)).toBeNull()
  })
})

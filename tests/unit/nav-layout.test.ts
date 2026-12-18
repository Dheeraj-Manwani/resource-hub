import { describe, expect, it } from "vitest"

import { resolveNavLayout } from "@/lib/nav-layout"

const keys = ["/a", "/b", "/c", "/d"]

describe("resolveNavLayout", () => {
  it("shows everything by default", () => {
    expect(resolveNavLayout(keys, null)).toEqual({
      order: keys,
      visible: keys,
      more: [],
    })
  })

  it("applies the saved order and what sits under More", () => {
    const result = resolveNavLayout(keys, {
      order: ["/d", "/c", "/b", "/a"],
      more: ["/c", "/a"],
    })
    expect(result.visible).toEqual(["/d", "/b"])
    expect(result.more).toEqual(["/c", "/a"])
  })

  it("keeps an item added after the layout was saved in the menu", () => {
    const result = resolveNavLayout(keys, {
      order: ["/c", "/a", "/d"],
      more: ["/d"],
    })
    // "/b" follows its default neighbour "/a".
    expect(result.visible).toEqual(["/c", "/a", "/b"])
  })

  it("ignores unknown and repeated keys", () => {
    const result = resolveNavLayout(keys, {
      order: ["/gone", "/b", "/b", "/a", "/c", "/d"],
      more: ["/gone"],
    })
    expect(result.order).toEqual(["/b", "/a", "/c", "/d"])
    expect(result.more).toEqual([])
  })
})

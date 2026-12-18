/** How the user arranged the main menu: `order` is every item's key in their
 * order, `more` the ones tucked under "More". Items are identified by href. */
export type NavLayout = { order: string[]; more: string[] }

/** Splits `keys` (the app's default order) into what stays in the menu and what
 * sits under More. Unknown saved keys are ignored, and an item added after the
 * layout was saved appears in the menu next to its default neighbour. */
export function resolveNavLayout(
  keys: string[],
  layout: NavLayout | null | undefined
) {
  if (!layout) return { order: [...keys], visible: [...keys], more: [] }
  const known = new Set(keys)
  const order = [...new Set(layout.order)].filter((key) => known.has(key))
  keys.forEach((key, index) => {
    if (order.includes(key)) return
    const previous = keys
      .slice(0, index)
      .reverse()
      .find((candidate) => order.includes(candidate))
    order.splice(previous ? order.indexOf(previous) + 1 : 0, 0, key)
  })
  const hidden = new Set(layout.more)
  return {
    order,
    visible: order.filter((key) => !hidden.has(key)),
    more: order.filter((key) => hidden.has(key)),
  }
}

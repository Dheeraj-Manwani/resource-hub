export type Placeholder = { start: number; end: number; text: string }

/** Common placeholder styles in prompts: `{{name}}`, `{name}`, `[NAME]`,
 * `<name>`. The single-delimiter forms only allow word characters, spaces,
 * dots and dashes, so JSON, code and plain brackets such as `[1]` or
 * `{"a": 1}` aren't mistaken for something to fill in. */
const PLACEHOLDER = new RegExp(
  [
    String.raw`\{\{[^{}\n]{1,60}\}\}`,
    String.raw`\{[A-Za-z_][\w .-]{0,59}\}`,
    String.raw`\[[A-Z][\w .-]{0,59}\]`,
    String.raw`<[A-Za-z_][\w .-]{0,59}>`,
  ].join("|"),
  "g"
)

export function findPlaceholders(text: string): Placeholder[] {
  return Array.from(text.matchAll(PLACEHOLDER), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
    text: match[0],
  }))
}

/** The first placeholder starting at or after `from`, wrapping to the first
 * one in the text when there is none left after it. */
export function nextPlaceholder(
  text: string,
  from: number
): Placeholder | null {
  const all = findPlaceholders(text)
  return all.find((p) => p.start >= from) ?? all[0] ?? null
}

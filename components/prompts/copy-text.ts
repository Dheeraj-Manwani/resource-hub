/** Writes to the clipboard entirely in the browser — no request is made.
 * Falls back to a hidden textarea where the async Clipboard API is unavailable
 * (insecure origins, some embedded webviews). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to the legacy path
  }
  const area = document.createElement("textarea")
  area.value = text
  area.setAttribute("readonly", "")
  area.style.cssText =
    "position:fixed;top:0;left:0;opacity:0;pointer-events:none"
  document.body.append(area)
  area.select()
  try {
    return document.execCommand("copy")
  } catch {
    return false
  } finally {
    area.remove()
  }
}

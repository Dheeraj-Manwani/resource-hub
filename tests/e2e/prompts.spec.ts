import type { Page } from "@playwright/test"

import { test, expect } from "./fixtures"

/** Counts completed responses from the prompts API so we can prove which
 * actions stay local. Responses (not requests) are counted because React
 * Strict Mode in `next dev` aborts and retries the very first query; the
 * aborted attempt never gets a response. */
function trackPromptRequests(page: Page) {
  const calls: string[] = []
  page.on("response", (response) => {
    const url = new URL(response.url())
    if (url.pathname.startsWith("/api/v1/prompts"))
      calls.push(`${response.request().method()} ${url.pathname}`)
  })
  return calls
}

/** A real Ctrl+V needs OS clipboard access; dispatching the paste event
 * exercises the same handler without it. */
async function pasteIntoPage(page: Page, text: string) {
  await page.evaluate((value) => {
    const data = new DataTransfer()
    data.setData("text/plain", value)
    document.body.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      })
    )
  }, text)
}

test("Prompts: paste to create, copy and search stay local, edit, delete with confirmation, restore from Trash", async ({
  page,
  context,
  testAccount,
}) => {
  void testAccount
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const projectResponse = await page.request.post("/api/v1/projects", {
    data: { name: "Prompt project" },
  })
  expect(projectResponse.ok()).toBe(true)
  const project = (await projectResponse.json()) as { id: string }

  const calls = trackPromptRequests(page)
  await page.goto(`/projects/${project.id}?tab=prompts`)
  await expect(page.getByText("No prompts yet")).toBeVisible({
    timeout: 90_000,
  })
  expect(calls).toEqual([`GET /api/v1/prompts`])

  // Ctrl+V opens the New prompt modal with the clipboard text already in it.
  const body = "Review this code.\nBe direct. Skip praise."
  await pasteIntoPage(page, body)
  const dialog = page.getByRole("dialog", { name: "New prompt" })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel("Prompt text")).toHaveValue(body)
  // Nothing is saved until Create.
  expect(calls).toEqual([`GET /api/v1/prompts`])

  // Enter in the title field creates it; a blank title uses the first line.
  await dialog.getByLabel("Title").press("Enter")
  await expect(dialog).toHaveCount(0)
  const card = page.getByRole("button", { name: "Copy Review this code." })
  await expect(card).toBeVisible()
  await expect.poll(() => calls.length).toBe(2)
  expect(calls[1]).toBe("POST /api/v1/prompts")
  await expect(page.getByRole("tab", { name: /Prompts\s*1/ })).toBeVisible()

  // Copy writes the clipboard and sends nothing.
  await card.click()
  await expect(card).toContainText("Copied")
  // Windows' clipboard stores line breaks as CRLF, so compare normalised text.
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied.replace(/\r\n/g, "\n")).toBe(body)
  // Clicking the card body copies too.
  await page.getByRole("heading", { name: "Review this code." }).click()
  expect(calls).toHaveLength(2)

  // Search is a local filter.
  await page.getByLabel("Search prompts").fill("zzz-nothing")
  await expect(page.getByText("No prompts match")).toBeVisible()
  await page.getByLabel("Search prompts").fill("direct")
  await expect(card).toBeVisible()
  await page.getByLabel("Search prompts").fill("")
  expect(calls).toHaveLength(2)

  // A second prompt through the New prompt button, with a typed title.
  await page.getByRole("button", { name: "New prompt", exact: true }).click()
  await dialog.getByLabel("Title").fill("Commit message")
  await dialog.getByLabel("Prompt text").fill("Write a conventional commit.")
  // Shift+Enter is a newline, Enter creates.
  await dialog.getByLabel("Prompt text").press("Shift+Enter")
  await expect(dialog.getByLabel("Prompt text")).toHaveValue(
    "Write a conventional commit.\n"
  )
  await dialog.getByLabel("Prompt text").press("Enter")
  await expect(dialog).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: "Copy Commit message" })
  ).toBeVisible()
  await expect.poll(() => calls.length).toBe(3)

  // Editing with no changes sends nothing; a real change sends one PATCH.
  await page.getByRole("button", { name: "Edit Commit message" }).click()
  const edit = page.getByRole("dialog", { name: "Edit prompt" })
  await edit.getByRole("button", { name: "Save", exact: true }).click()
  await expect(edit).toHaveCount(0)
  expect(calls).toHaveLength(3)
  await page.getByRole("button", { name: "Edit Commit message" }).click()
  await edit.getByLabel("Title").fill("Commit message v2")
  await edit.getByRole("button", { name: "Save", exact: true }).click()
  await expect(
    page.getByRole("button", { name: "Copy Commit message v2" })
  ).toBeVisible()
  await expect.poll(() => calls.length).toBe(4)
  expect(calls[3]).toMatch(/^PATCH \/api\/v1\/prompts\//)

  // Delete asks first; cancelling does nothing.
  await page.getByRole("button", { name: "Delete Commit message v2" }).click()
  const confirm = page.getByRole("dialog", {
    name: 'Delete "Commit message v2"?',
  })
  await expect(confirm).toBeVisible()
  await confirm.getByRole("button", { name: "Cancel" }).click()
  await expect(confirm).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: "Copy Commit message v2" })
  ).toBeVisible()
  expect(calls).toHaveLength(4)

  // Confirming moves it to Trash.
  await page.getByRole("button", { name: "Delete Commit message v2" }).click()
  await confirm.getByRole("button", { name: "Delete", exact: true }).click()
  await expect(
    page.getByRole("button", { name: "Copy Commit message v2" })
  ).toHaveCount(0)
  await expect.poll(() => calls.length).toBe(5)
  expect(calls[4]).toMatch(/^DELETE \/api\/v1\/prompts\//)

  // It survives a reload (server truth) and the deleted one stays gone.
  await page.reload()
  await expect(
    page.getByRole("button", { name: "Copy Review this code." })
  ).toBeVisible({ timeout: 90_000 })
  await expect(
    page.getByRole("button", { name: "Copy Commit message v2" })
  ).toHaveCount(0)

  // Restore from Trash brings it back.
  await page.goto("/trash")
  await expect(page.getByText("Commit message v2")).toBeVisible({
    timeout: 90_000,
  })
  await page.getByRole("button", { name: "Restore", exact: true }).click()
  await expect(
    page.getByText("Restored", { exact: true }).first()
  ).toBeVisible()
  await expect(page.getByText("Commit message v2")).toHaveCount(0)
  await page.goto(`/projects/${project.id}?tab=prompts`)
  await expect(
    page.getByRole("button", { name: "Copy Commit message v2" })
  ).toBeVisible({ timeout: 90_000 })
  await page.screenshot({
    path: "test-results/prompts-tab.png",
    fullPage: true,
  })
})

test("Prompts: Fill in & copy swaps placeholders in a throwaway copy and never saves", async ({
  page,
  context,
  testAccount,
}) => {
  void testAccount
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const projectResponse = await page.request.post("/api/v1/projects", {
    data: { name: "Fill project" },
  })
  const project = (await projectResponse.json()) as { id: string }
  const original = "Write an email to {name} at {{company}}.\nKeep it short."
  const created = await page.request.post("/api/v1/prompts", {
    data: { projectId: project.id, title: "Cold email", body: original },
  })
  expect(created.ok()).toBe(true)

  const calls = trackPromptRequests(page)
  await page.goto(`/projects/${project.id}?tab=prompts`)
  await page
    .getByRole("button", { name: "Fill in placeholders for Cold email" })
    .click({ timeout: 90_000 })
  const dialog = page.getByRole("dialog", { name: "Fill in & copy" })
  const area = dialog.getByLabel("Prompt text to fill in")
  await expect(dialog.getByRole("status")).toHaveText("2 placeholders left")

  // The first placeholder starts selected, so typing replaces it.
  await expect
    .poll(() =>
      area.evaluate((el: HTMLTextAreaElement) =>
        el.value.slice(el.selectionStart, el.selectionEnd)
      )
    )
    .toBe("{name}")
  await page.keyboard.type("Priya")
  await expect(dialog.getByRole("status")).toHaveText("1 placeholder left")
  await dialog.getByRole("button", { name: "Next placeholder" }).click()
  await page.keyboard.type("Acme")
  await expect(dialog.getByRole("status")).toHaveText("All placeholders filled")
  await expect(area).toHaveValue(
    "Write an email to Priya at Acme.\nKeep it short."
  )

  await page.screenshot({ path: "test-results/prompts-fill.png" })
  await dialog.getByRole("button", { name: "Copy", exact: true }).click()
  await expect(dialog).toContainText("Copied")
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboard.replace(/\r\n/g, "\n")).toBe(
    "Write an email to Priya at Acme.\nKeep it short."
  )

  // Reset restores the original text.
  await dialog.getByRole("button", { name: "Reset" }).click()
  await expect(area).toHaveValue(original)
  await dialog.getByLabel("Prompt text to fill in").fill("scratch edit")

  // Closing discards the scratch copy; the saved prompt is untouched and the
  // whole interaction sent no request beyond the initial load.
  await dialog
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click()
  await expect(dialog).toHaveCount(0)
  await page
    .getByRole("button", { name: "Fill in placeholders for Cold email" })
    .click()
  await expect(area).toHaveValue(original)
  await dialog
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click()
  expect(calls.filter((call) => !call.startsWith("GET "))).toEqual([])

  await page.reload()
  await expect(
    page.getByRole("button", { name: "Copy Cold email" })
  ).toBeVisible({ timeout: 90_000 })
  const saved = await page.request.get(
    `/api/v1/prompts?projectId=${project.id}`
  )
  const { items } = (await saved.json()) as { items: { body: string }[] }
  expect(items[0].body).toBe(original)
})

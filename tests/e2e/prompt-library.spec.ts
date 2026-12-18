import type { Page } from "@playwright/test"

import { test, expect } from "./fixtures"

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

/** Runs `action` and waits for the write it causes to be accepted. */
async function saved(
  page: Page,
  method: string,
  path: RegExp,
  action: () => Promise<unknown>
) {
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === method && path.test(new URL(r.url()).pathname)
  )
  await action()
  expect((await response).ok()).toBe(true)
}

const FOLDERS = /^\/api\/v1\/prompt-folders(\/|$)/
const PROMPTS = /^\/api\/v1\/prompts(\/|$)/

test("Prompt library: folders, filing, project tab and search", async ({
  page,
  testAccount,
}) => {
  void testAccount
  const projectResponse = await page.request.post("/api/v1/projects", {
    data: { name: "Library project" },
  })
  const project = (await projectResponse.json()) as { id: string }

  await page.goto("/prompts")
  await expect(page.getByText("No prompts yet")).toBeVisible({
    timeout: 90_000,
  })
  const panel = page.getByRole("navigation", { name: "Prompt folders" })
  const folder = (name: string) =>
    panel.getByRole("button", { name: new RegExp(`^${name}\\s*\\d+$`) })
  const options = (name: string) =>
    panel.getByRole("button", { name: `${name} folder options` })

  async function nameFolder(name: string) {
    await page.getByLabel("Folder name").fill(name)
    await saved(page, "POST", FOLDERS, () => page.keyboard.press("Enter"))
  }

  // Three levels of folders; the third offers no further subfolder.
  await panel.getByRole("button", { name: "New folder" }).click()
  await nameFolder("Work")
  await options("Work").click()
  await page.getByRole("menuitem", { name: "New subfolder" }).click()
  await nameFolder("Emails")
  await options("Emails").click()
  await page.getByRole("menuitem", { name: "New subfolder" }).click()
  await nameFolder("Clients")
  await options("Clients").click()
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeVisible()
  await expect(
    page.getByRole("menuitem", { name: "New subfolder" })
  ).toHaveCount(0)
  await page.keyboard.press("Escape")

  // Pasting inside a folder files the prompt there.
  await folder("Emails").click()
  await expect(page).toHaveURL(/folder=/)
  await pasteIntoPage(page, "Cold outreach\nWrite to {name}.")
  const create = page.getByRole("dialog", { name: "New prompt" })
  await expect(create.getByRole("combobox", { name: "Folder" })).toContainText(
    "Work / Emails"
  )
  await saved(page, "POST", PROMPTS, () =>
    create.getByRole("button", { name: "Create" }).click()
  )
  await expect(folder("Work")).toContainText("1")
  await expect(folder("Emails")).toContainText("1")

  // A prompt made from "All prompts" is unfiled, then moved by button.
  await folder("All prompts").click()
  await pasteIntoPage(page, "Loose note")
  await saved(page, "POST", PROMPTS, () =>
    create.getByRole("button", { name: "Create" }).click()
  )
  await expect(folder("Unfiled")).toContainText("1")
  await page.getByRole("button", { name: "Move Loose note to folder" }).click()
  await saved(page, "PATCH", PROMPTS, () =>
    page
      .getByRole("dialog", { name: /^Move/ })
      .getByRole("button", { name: "Clients" })
      .click()
  )
  await expect(folder("Clients")).toContainText("1")
  await expect(folder("Unfiled")).toContainText("0")
  await expect(folder("Work")).toContainText("2")

  // Dragging a card onto a folder moves it too.
  await saved(page, "PATCH", PROMPTS, () =>
    page.getByRole("heading", { name: "Loose note" }).dragTo(folder("Unfiled"))
  )
  await expect(folder("Unfiled")).toContainText("1")

  // Deleting a folder keeps its contents, one level up.
  await options("Emails").click()
  await page.getByRole("menuitem", { name: "Delete folder" }).click()
  const confirm = page.getByRole("dialog", { name: /Delete folder/ })
  await expect(confirm).toContainText("move to Work")
  await saved(page, "DELETE", FOLDERS, () =>
    confirm.getByRole("button", { name: "Delete folder" }).click()
  )
  await expect(folder("Emails")).toHaveCount(0)
  await page.reload()
  await expect(folder("Clients")).toBeVisible({ timeout: 90_000 })
  await expect(folder("Work")).toContainText("1")
  await folder("Work").click()
  await expect(
    page.getByRole("button", { name: "Copy Cold outreach" })
  ).toBeVisible()

  // The project tab can take an existing prompt from the library.
  await page.goto(`/projects/${project.id}?tab=prompts`)
  await page
    .getByRole("button", { name: "Add existing" })
    .click({ timeout: 90_000 })
  const add = page.getByRole("dialog", { name: "Add existing prompts" })
  await add.getByRole("checkbox", { name: /Cold outreach/ }).click()
  await saved(page, "PATCH", PROMPTS, () =>
    add.getByRole("button", { name: /^Add/ }).click()
  )
  await expect(
    page.getByRole("button", { name: "Copy Cold outreach" })
  ).toBeVisible()

  // ⌘K finds it by part of a word and opens it in the library.
  await page.goto("/prompts")
  await expect(folder("Work")).toContainText("1", { timeout: 90_000 })
  await page.keyboard.press("Control+k")
  await page.getByPlaceholder("Search everything, or jump to…").fill("outrea")
  await page.getByRole("option", { name: "Cold outreach" }).click()
  const editor = page.getByRole("dialog", { name: "Edit prompt" })
  await expect(editor.getByLabel("Prompt text")).toHaveValue(
    /Write to \{name\}/
  )
  await expect(editor.getByRole("button", { name: "Project" })).toContainText(
    "Library project"
  )
  await editor.getByRole("button", { name: "Cancel" }).click()
  await expect(page).not.toHaveURL(/prompt=/)

  // The full search page lists it too, and hides filters it can't match.
  await page.goto("/search?q=outrea")
  await expect(page.getByRole("heading", { name: /^Prompts/ })).toBeVisible({
    timeout: 90_000,
  })
  await expect(
    page.getByRole("button", { name: /^Cold outreach \w{3} / })
  ).toBeVisible()

  // Deleting from the project removes it from the library as well.
  await page.goto(`/projects/${project.id}?tab=prompts`)
  await page
    .getByRole("button", { name: "Delete Cold outreach" })
    .click({ timeout: 90_000 })
  const remove = page.getByRole("dialog", { name: /Delete/ })
  await expect(remove).toContainText("disappears from your prompt library")
  await saved(page, "DELETE", PROMPTS, () =>
    remove.getByRole("button", { name: "Delete", exact: true }).click()
  )
  await page.goto("/prompts")
  await expect(
    page.getByRole("button", { name: "Copy Loose note" })
  ).toBeVisible({ timeout: 90_000 })
  await expect(
    page.getByRole("button", { name: "Copy Cold outreach" })
  ).toHaveCount(0)
  await page.screenshot({ path: "test-results/prompt-library.png" })
})

test("Menu: tuck items under More, reorder them, and keep it after reload", async ({
  page,
  testAccount,
}) => {
  void testAccount
  await page.goto("/prompts")
  const nav = page.getByRole("navigation", { name: "Main" })
  const link = (name: string) => nav.getByRole("link", { name, exact: true })
  await expect(link("Tags")).toBeVisible({ timeout: 90_000 })
  const more = nav.getByRole("button", { name: "More", exact: true })
  await more.click()
  await nav.getByRole("button", { name: "Customize menu" }).click()
  const dialog = page.getByRole("dialog", { name: "Customize menu" })
  await dialog.getByRole("switch", { name: "Show Tags in the menu" }).click()
  await dialog.getByRole("button", { name: "Move Prompts up" }).click()

  // The handle reorders by dragging.
  const rows = dialog.getByRole("list", { name: "Menu order" }).locator("li")
  const from = await rows
    .filter({ hasText: "Habits" })
    .locator("[data-drag-handle]")
    .boundingBox()
  const to = await rows
    .filter({ hasText: "Tasks" })
    .locator("[data-drag-handle]")
    .boundingBox()
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2)
  await page.mouse.down()
  await page.mouse.move(to!.x + to!.width / 2, to!.y + to!.height / 2, {
    steps: 10,
  })
  await page.mouse.up()
  await expect(rows.nth(2)).toContainText("Habits")
  await page.screenshot({ path: "test-results/customize-menu.png" })
  await saved(page, "PATCH", /^\/api\/v1\/settings$/, () =>
    dialog.getByRole("button", { name: "Save" }).click()
  )

  const expected = [
    "Overview",
    "Resources",
    "Habits",
    "Tasks",
    "Calendar",
    "Prompts",
    "Docs",
    "Search",
  ]
  await page.reload()
  await expect(link("Overview")).toBeVisible({ timeout: 90_000 })
  await expect(nav.getByRole("link")).toHaveText(expected)
  await more.click()
  await expect(nav.getByRole("link")).toHaveText([...expected, "Tags"])
  await page.screenshot({ path: "test-results/menu-more.png" })

  // Being on a page under More opens it.
  await page.goto("/tags")
  await expect(link("Tags")).toHaveAttribute("aria-current", "page", {
    timeout: 90_000,
  })
})

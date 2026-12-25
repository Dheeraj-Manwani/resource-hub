import ExcelJS from "exceljs"
import { describe, expect, it } from "vitest"
import type { IWorkbookData } from "@univerjs/presets"
import { exportExcel, importExcel } from "@/lib/docs/excel"
import {
  cellLink,
  findLink,
  formulaLink,
  withHiddenLink,
} from "@/lib/docs/links"
import { parseFilePreview } from "@/lib/server/file-preview"

async function linkWorkbook() {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet("Links")
  sheet.getCell("A1").value = {
    text: "Apply here",
    hyperlink: "https://example.com/apply",
  }
  sheet.getCell("B1").value = {
    text: { richText: [{ text: "Styled " }, { text: "label" }] },
    hyperlink: "https://example.com/styled",
  } as unknown as ExcelJS.CellValue
  sheet.getCell("C1").value = {
    text: "Mail us",
    hyperlink: "mailto:team@example.com",
  }
  sheet.getCell("D1").value = {
    formula: 'HYPERLINK("https://example.com/formula","Go")',
    result: "Go",
  }
  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer
}

describe("cell links", () => {
  it("finds web links in text without trailing punctuation", () => {
    expect(findLink("Apply: https://example.com/a?b=1#c.")).toBe(
      "https://example.com/a?b=1#c"
    )
    expect(findLink("(see http://example.com/x),")).toBe("http://example.com/x")
    expect(findLink("https://en.wikipedia.org/wiki/A_(b)")).toBe(
      "https://en.wikipedia.org/wiki/A_(b)"
    )
    expect(findLink("https://one.test and https://two.test")).toBe(
      "https://one.test"
    )
    expect(findLink("javascript:alert(1) file:///etc ftp://x.test")).toBe(
      undefined
    )
    expect(findLink("https://")).toBe(undefined)
    expect(formulaLink('=HYPERLINK("javascript:alert(1)","x")')).toBe(undefined)
  })

  it("drops a hidden link once the cell text changes", () => {
    const custom = withHiddenLink("https://example.com/apply", "Apply here")
    expect(cellLink({ v: "Apply here", custom })).toBe(
      "https://example.com/apply"
    )
    expect(cellLink({ v: "Rejected", custom })).toBe(undefined)
    expect(cellLink({ v: "https://new.test", custom })).toBe("https://new.test")
    expect(cellLink({ custom })).toBe(undefined)
    expect(
      cellLink({
        v: "Apply here",
        custom: withHiddenLink("javascript:alert(1)", "Apply here"),
      })
    ).toBe(undefined)
  })

  it("keeps links hidden behind text through Excel import and export", async () => {
    const imported = await importExcel(await linkWorkbook())
    const cells = imported.sheets!.sheet1.cellData![0]
    expect(cellLink(cells[0])).toBe("https://example.com/apply")
    expect(cells[1].v).toBe("Styled label")
    expect(cellLink(cells[1])).toBe("https://example.com/styled")
    expect(cellLink(cells[2])).toBe(undefined)
    expect(cellLink(cells[3])).toBe("https://example.com/formula")

    const again = await importExcel(
      await exportExcel(imported as IWorkbookData)
    )
    const after = again.sheets!.sheet1.cellData![0]
    expect(after[0].v).toBe("Apply here")
    expect(cellLink(after[0])).toBe("https://example.com/apply")
    expect(cellLink(after[1])).toBe("https://example.com/styled")
    expect(cellLink(after[3])).toBe("https://example.com/formula")
  })

  it("sends hidden web links with an uploaded file's preview", async () => {
    const result = await parseFilePreview(
      Buffer.from(await linkWorkbook()),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "links.xlsx"
    )
    if (result.kind !== "spreadsheet") throw new Error("Expected spreadsheet")
    expect(result.sheets[0].rows[0]).toEqual([
      "Apply here",
      "Styled label",
      "Mail us",
      "Go",
    ])
    expect(result.sheets[0].links).toEqual({
      "0,0": "https://example.com/apply",
      "0,1": "https://example.com/styled",
      "0,3": "https://example.com/formula",
    })
  })
})

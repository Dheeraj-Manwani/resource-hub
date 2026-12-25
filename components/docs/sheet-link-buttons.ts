import {
  InterceptorEffectEnum,
  type ICellCustomRender,
  type ICellRenderContext,
  type Univer,
  WrapStrategy,
} from "@univerjs/presets"
import {
  INTERCEPTOR_POINT,
  SheetInterceptorService,
} from "@univerjs/preset-sheets-core"
import { cellLink } from "@/lib/docs/links"

const WIDTH = 50
const ICON_WIDTH = 18
const HEIGHT = 18
const INSET = 3

function buttonWidth(cellWidth: number) {
  return cellWidth - INSET * 2 >= WIDTH * 2 ? WIDTH : ICON_WIDTH
}

/** Right edge of the cell, shrinking to an icon in narrow columns. */
function buttonBox({ primaryWithCoord: cell }: ICellRenderContext) {
  const box = cell.isMerged || cell.isMergedMainCell ? cell.mergeInfo : cell
  const space = box.endX - box.startX - INSET * 2
  const height = Math.min(HEIGHT, box.endY - box.startY - 2)
  if (space < ICON_WIDTH || height < 12) return
  const width = buttonWidth(box.endX - box.startX)
  return {
    x: box.endX - INSET - width,
    y: box.startY + (box.endY - box.startY - height) / 2,
    width,
    height,
  }
}

/**
 * Draws an "Open" button over every cell that holds a web link. Univer paints
 * cells on a canvas, so the button is added at render time and never saved.
 */
export function addLinkButtons(univer: Univer, host: HTMLElement) {
  let stopWaiting = () => {}

  // Open on release: browsers block popups from a touch that has only started,
  // and a drag that began on the button should select cells instead.
  function openOnRelease(url: string, x: number, y: number) {
    stopWaiting()
    const release = (event: PointerEvent) => {
      stopWaiting()
      if (Math.hypot(event.clientX - x, event.clientY - y) < 8)
        window.open(url, "_blank", "noopener,noreferrer")
    }
    const cancel = () => stopWaiting()
    window.addEventListener("pointerup", release, true)
    window.addEventListener("pointercancel", cancel, true)
    stopWaiting = () => {
      window.removeEventListener("pointerup", release, true)
      window.removeEventListener("pointercancel", cancel, true)
    }
  }

  // Univer owns the canvas cursor, so the hover state is set on its host.
  function hover(url: string | null) {
    host.classList.toggle("[&_canvas]:cursor-pointer!", !!url)
    if (url) host.title = url
    else host.removeAttribute("title")
  }

  function button(url: string): ICellCustomRender {
    return {
      drawWith(ctx, info) {
        const box = buttonBox(info)
        if (!box) return
        ctx.save()
        ctx.beginPath()
        ctx.roundRect(box.x, box.y, box.width, box.height, 4)
        ctx.fillStyle = "#2563eb"
        ctx.fill()
        ctx.fillStyle = "#ffffff"
        ctx.font = "600 11px Arial, sans-serif"
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(
          box.width === WIDTH ? "Open ↗" : "↗",
          box.x + box.width / 2,
          box.y + box.height / 2 + 0.5
        )
        ctx.restore()
      },
      isHit({ x, y }, info) {
        const box = buttonBox(info)
        return (
          !!box &&
          x >= box.x &&
          x <= box.x + box.width &&
          y >= box.y &&
          y <= box.y + box.height
        )
      },
      onPointerDown(_info, event) {
        if (event.button === 0) openOnRelease(url, event.clientX, event.clientY)
      },
      onPointerEnter: () => hover(url),
      onPointerLeave: () => hover(null),
    }
  }

  const registration = univer
    .__getInjector()
    .get(SheetInterceptorService)
    .intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
      id: "resource-link-button",
      effect: InterceptorEffectEnum.Style,
      // Above Univer's own fallback at -1, which ends the chain.
      priority: 1,
      handler: (cell, location, next) => {
        const url = cell && cellLink(cell)
        if (!url) return next(cell)
        // Never write into the stored cell, or the button would be saved.
        const shown = { ...cell }
        const style = location.workbook.getStyles().get(shown.s)
        // Clip instead of spilling a long address past the button.
        shown.s = {
          ...style,
          tb:
            style?.tb === WrapStrategy.WRAP
              ? WrapStrategy.WRAP
              : WrapStrategy.CLIP,
        }
        shown.fontRenderExtension = {
          ...shown.fontRenderExtension,
          rightOffset:
            buttonWidth(location.worksheet.getColumnWidth(location.col)) +
            INSET * 2,
        }
        shown.customRender = [...(shown.customRender ?? []), button(url)]
        return next(shown)
      },
    })

  return {
    dispose() {
      stopWaiting()
      hover(null)
      registration.dispose()
    },
  }
}

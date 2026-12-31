import { useEffect, useState } from 'react'

/**
 * 요소의 폭(CSS px)을 따라간다 (phase 26, PDF 쪽을 패널 폭에 맞춰 그릴 때). 돌려준 ref를 요소에 붙인다.
 * 붙이기 전이거나 아직 재지 못했으면 undefined다.
 */
export function useElementWidth() {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [width, setWidth] = useState<number | undefined>(undefined)

  useEffect(() => {
    if (element === null) return
    const observer = new ResizeObserver((entries) => {
      const entry = entries.at(-1)
      if (entry !== undefined) setWidth(entry.contentRect.width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  return [setElement, width] as const
}

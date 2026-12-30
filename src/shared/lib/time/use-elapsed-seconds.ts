import { useCallback, useSyncExternalStore } from 'react'

const TICK_MS = 1000

/**
 * `startedAt`(ms)부터 지난 초. 1초마다 다시 센다. 시작 시각이 없으면 null이고 타이머를 두지 않는다.
 * 제품 레이어는 타이머를 쓰지 않으므로(CLAUDE.md "코드 규칙") 여기서 외부 구독(시계)으로 만든다 (phase 22).
 * 시계가 시작보다 앞이면(다른 PC의 시각) 0이다.
 */
export function useElapsedSeconds(startedAt: number | null): number | null {
  const subscribe = useCallback(
    (onTick: () => void) => {
      if (startedAt === null) return () => {}
      const id = setInterval(onTick, TICK_MS)
      return () => clearInterval(id)
    },
    [startedAt],
  )
  const read = () =>
    startedAt === null ? null : Math.max(0, Math.floor((Date.now() - startedAt) / TICK_MS))
  return useSyncExternalStore(subscribe, read, read)
}

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useNavigationType } from 'react-router'

/**
 * 대화 화면이 갈 곳. `key`가 바뀔 때만 옮긴다.
 * - `end`: 맨 아래(질문창 바로 위까지)
 * - `element`: 그 id의 요소 위쪽이 화면 위에 오게(요소의 `scroll-margin-top`만큼 띄운다)
 * - `stay`: 옮기지 않는다
 */
export type ScrollTarget =
  { key: string; to: 'end' | 'stay' } | { key: string; to: 'element'; elementId: string }

/** 움직임 줄이기 설정이면 바로, 아니면 부드럽게 */
function motion(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
}

function scrollToEnd(behavior: ScrollBehavior) {
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior })
}

/**
 * 대화 화면 스크롤 (phase 10).
 * - 열 때: 메시지를 처음 받으면(`ready`) 맨 아래(최신)로 바로 간다. 뒤로·앞으로 가기로 와서 `ScrollRestoration`이
 *   저장된 위치로 이미 옮겼으면 그대로 둔다.
 * - 연 뒤: `target.key`가 바뀌면 그곳으로 간다. 열 때의 목표로는 가지 않는다.
 *
 * `useEffect`라 `ScrollRestoration`(바깥 레이아웃의 `useLayoutEffect`)보다 뒤에 돈다.
 */
export function useChatScroll(ready: boolean, target: ScrollTarget) {
  const navigationType = useNavigationType()
  /** 지금까지 본 마지막 key. 열기 전에는 null */
  const seen = useRef<string | null>(null)
  const { key, to } = target
  const elementId = target.to === 'element' ? target.elementId : undefined

  useEffect(() => {
    if (!ready) return
    if (seen.current === null) {
      seen.current = key
      if (navigationType === 'POP' && window.scrollY > 0) return
      scrollToEnd('instant')
      return
    }
    if (seen.current === key) return
    seen.current = key
    if (to === 'end') scrollToEnd(motion())
    else if (to === 'element' && elementId !== undefined) {
      document.getElementById(elementId)?.scrollIntoView({ block: 'start', behavior: motion() })
    }
  }, [ready, key, to, elementId, navigationType])
}

/**
 * 위에 내용이 붙어도 보던 요소를 화면에서 제자리에 둔다 (이전 메시지 더 보기, phase 10).
 * 받기 전에 돌려준 함수로 요소를 잡아 두면, `key`(첫 메시지 id)가 바뀐 뒤 그 요소가 밀린 만큼 스크롤한다.
 * 브라우저가 이미 제자리에 두었으면(scroll anchoring) 차이가 0이라 옮기지 않는다.
 */
export function useKeepInView(key: string | undefined) {
  const held = useRef<{ element: Element; top: number } | null>(null)

  useLayoutEffect(() => {
    const current = held.current
    if (current === null) return
    held.current = null
    if (!current.element.isConnected) return
    const moved = current.element.getBoundingClientRect().top - current.top
    if (moved !== 0) window.scrollBy(0, moved)
  }, [key])

  return useCallback((element: Element | null) => {
    held.current = element && { element, top: element.getBoundingClientRect().top }
  }, [])
}

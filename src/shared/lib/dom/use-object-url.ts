import { useCallback, useSyncExternalStore } from 'react'

/** Blob마다 하나의 `blob:` 주소와 그 주소를 쓰는 곳의 수. 아무도 안 쓰면 바로 놓는다(revoke) */
const urls = new Map<Blob, { url: string; users: number }>()

function retain(blob: Blob) {
  let entry = urls.get(blob)
  if (entry === undefined) {
    entry = { url: URL.createObjectURL(blob), users: 0 }
    urls.set(blob, entry)
  }
  entry.users += 1
  const held = entry
  return () => {
    held.users -= 1
    if (held.users > 0) return
    URL.revokeObjectURL(held.url)
    urls.delete(blob)
  }
}

/**
 * Blob을 iframe·img에 넣을 `blob:` 주소로 바꾼다. Blob이 바뀌거나 화면에서 사라지면 앞 주소를 놓는다.
 * 주소는 구독할 때 만든다(렌더 중이 아니라). React는 구독한 뒤 값이 바뀌었으면 다시 그리므로 처음 한 번은 undefined다.
 * StrictMode가 구독을 풀었다 다시 하면 놓은 주소 대신 새 주소를 만들어 다시 그린다.
 */
export function useObjectUrl(blob: Blob | undefined) {
  const subscribe = useCallback(() => (blob === undefined ? () => {} : retain(blob)), [blob])
  const getSnapshot = () => (blob === undefined ? undefined : urls.get(blob)?.url)
  return useSyncExternalStore(subscribe, getSnapshot, () => undefined)
}

import type { ComponentProps } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'

import { OPENED_BY_SOURCE_LINK, SOURCE_PARAM } from '../lib/source-param'

type SourceLinkProps = Omit<ComponentProps<typeof Link>, 'to' | 'replace' | 'state'> & {
  /** `sourceSearch`로 만든 `?source=` 검색 문자열. 지금 대화 주소에 붙는다 */
  to: string
  /** 지금 보이는 것인지. 없으면 같은 출처가 패널에 열려 있는지(보기와 관계없이)로 정한다. 패널 안 보기 줄은 보기까지 따진다 (phase 15) */
  current?: boolean
}

/**
 * 출처 원문 패널을 여는 링크 (phase 08). 주소에 상태를 두어 Ctrl·Cmd+클릭이면 패널이 열린 대화가 새 탭에 뜬다.
 * - 패널이 닫혀 있으면 기록을 쌓는다(뒤로 가기 = 닫기). 닫기 버튼이 이 기록으로 돌아가려고 `state`에 표시를 남긴다.
 * - 이미 열려 있으면 기록을 바꾼다. 처음 열 때의 표시(`state`)는 그대로 넘긴다.
 * - 지금 패널에 열린 출처면 `aria-current`다. 모양은 `aria-[current=true]:`로 준다.
 */
export function SourceLink({ to, current: currentProp, ...props }: SourceLinkProps) {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const opened = searchParams.get(SOURCE_PARAM)
  const current =
    currentProp ?? (opened !== null && opened === new URLSearchParams(to).get(SOURCE_PARAM))

  return (
    <Link
      {...props}
      to={to}
      replace={opened !== null}
      state={opened !== null ? location.state : OPENED_BY_SOURCE_LINK}
      aria-current={current ? 'true' : undefined}
    />
  )
}

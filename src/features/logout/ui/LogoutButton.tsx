import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router'

import { logout, sessionKeys } from '@/entities/session'
import { routes } from '@/shared/config'
import { Button } from '@/shared/ui/button'

/**
 * 로그아웃 아이콘 버튼 (phase 11). 계약 3번을 부르고, 쿼리 캐시를 비운 뒤 로그인 화면으로 바꾼다.
 * 실패하면 쿠키가 남아 있을 수 있어 로그인 상태를 그대로 두고 문장을 보인다. 문장은 버튼 뒤 형제라
 * 부르는 쪽이 `errorClassName`으로 자리를 정한다(사이드바는 줄 아래 한 칸 전체).
 */
export function LogoutButton({ errorClassName }: { errorClassName?: string }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const leave = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.removeQueries()
      queryClient.setQueryData(sessionKeys.me(), null)
      void navigate(routes.login(), { replace: true })
    },
  })

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="로그아웃"
        aria-disabled={leave.isPending}
        onClick={() => {
          if (!leave.isPending) leave.mutate()
        }}
      >
        <LogOut />
      </Button>
      {leave.isError && (
        <p role="alert" className={errorClassName}>
          로그아웃하지 못했습니다. 잠시 뒤 다시 시도해 주세요.
        </p>
      )}
    </>
  )
}

/** 계약 v4 2·4번 응답: 로그인한 컨설턴트 */
export type ConsultantDto = {
  consultant_id: number
  name: string
  email: string
}

/** 화면용 계정 */
export type Consultant = {
  consultantId: number
  name: string
  email: string
}

/** 계약 2번 요청 */
export type LoginInput = { email: string; password: string }

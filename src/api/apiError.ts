interface ApiFailure {
  response?: { data?: { code?: string; message?: string } };
}

/** 서버가 오류와 함께 보낸 코드와 이유. 응답을 받지 못했으면 빈 객체 */
export const failureOf = (error: unknown) => (error as ApiFailure)?.response?.data ?? {};

export const errorCode = (error: unknown) => failureOf(error).code;

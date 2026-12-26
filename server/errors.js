/** 화면에 그대로 보여 줘도 되는 오류. code 는 화면이 상황을 구분하는 데 쓴다. */
export class ApiError extends Error {
  constructor(message, code = 'API_ERROR', status = 400, extra = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.extra = extra;
  }
}
export const fail = (message, code, status, extra) => { throw new ApiError(message, code, status, extra); };

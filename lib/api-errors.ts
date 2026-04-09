export type ApiErrorCode =
  | "INVALID_RUN_INPUT"
  | "RUN_ALREADY_ACTIVE"
  | "RUN_NOT_ACTIVE"
  | "RUN_NOT_FOUND"
  | "RUN_SEED_KEY_REQUIRED"
  | "MATCH_NOT_FOUND"
  | "MATCH_RESOLVE_FAILED"
  | "INTERNAL_ERROR";

export interface ApiErrorPayload {
  details?: unknown;
  errorCode: ApiErrorCode;
}

export function toApiErrorCode(error: unknown): ApiErrorCode {
  if (!(error instanceof Error)) {
    return "INTERNAL_ERROR";
  }

  switch (error.message) {
    case "RUN_ALREADY_ACTIVE":
    case "RUN_SEED_KEY_REQUIRED":
      return error.message;
    default:
      return "INTERNAL_ERROR";
  }
}

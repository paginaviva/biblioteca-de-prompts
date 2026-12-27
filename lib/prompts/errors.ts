export type PromptDomainErrorCode =
  | "invalidInput"
  | "invalidTaxonomy"
  | "promptNotFound"
  | "versionConflict"
  | "forbidden"

export class PromptDomainError extends Error {
  readonly code: PromptDomainErrorCode
  readonly status: number
  readonly details?: Record<string, unknown>

  constructor(
    code: PromptDomainErrorCode,
    status: number,
    details?: Record<string, unknown>
  ) {
    super(code)
    this.name = "PromptDomainError"
    this.code = code
    this.status = status
    this.details = details
  }
}

export function isPromptDomainError(
  error: unknown
): error is PromptDomainError {
  return error instanceof PromptDomainError
}

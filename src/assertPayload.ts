import { guardPayload } from "./guardPayload.js";
import type {
  GuardOptions,
  InferPayload,
  PayloadSchema,
  ValidationError,
} from "./types.js";

export class PayloadValidationError extends Error {
  readonly code = "PAYLOAD_VALIDATION_FAILED";
  readonly errors: ValidationError[];

  constructor(errors: ValidationError[]) {
    super(`Payload validation failed with ${errors.length} error(s)`);
    this.name = "PayloadValidationError";
    this.errors = errors;
  }
}

export function assertPayload<const Schema extends PayloadSchema>(
  payload: unknown,
  schema: Schema,
  options: GuardOptions = {},
): InferPayload<Schema> {
  const result = guardPayload(payload, schema, options);

  if (!result.valid) {
    throw new PayloadValidationError(result.errors);
  }

  return result.data;
}

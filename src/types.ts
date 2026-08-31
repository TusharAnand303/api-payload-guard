export type FieldType =
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "array"
  | "object"
  | "null"
  | "any";

export type StringFormat =
  | "email"
  | "url"
  | "uuid"
  | "iso-date"
  | "iso-datetime";

export type UnknownFieldsMode = "reject" | "strip" | "preserve";

export type ValidationErrorCode =
  | "INVALID_PAYLOAD"
  | "REQUIRED_FIELD"
  | "INVALID_TYPE"
  | "UNKNOWN_FIELD"
  | "UNSAFE_KEY"
  | "INVALID_ENUM"
  | "MIN_LENGTH"
  | "MAX_LENGTH"
  | "PATTERN_MISMATCH"
  | "INVALID_FORMAT"
  | "NOT_FINITE"
  | "MINIMUM"
  | "MAXIMUM"
  | "MULTIPLE_OF"
  | "MIN_ITEMS"
  | "MAX_ITEMS"
  | "UNIQUE_ITEMS"
  | "CUSTOM_VALIDATION"
  | "TRANSFORM_FAILED"
  | "DEFAULT_FAILED"
  | "MAX_DEPTH"
  | "CIRCULAR_REFERENCE";

export interface ValidationContext {
  /** Dot/bracket path of the value currently being validated. */
  path: string;
  /** The original root payload. */
  root: unknown;
  /** The object or array that contains the current value. */
  parent: unknown;
}

export type CustomValidator<Value = unknown> = (
  value: Value,
  context: ValidationContext,
) => boolean | string;

export type ValueTransformer<Value = unknown> = (
  value: Value,
  context: ValidationContext,
) => Value;

export interface FieldRule<Value = unknown> {
  type: FieldType;
  required?: boolean;
  nullable?: boolean;
  default?: Value | (() => Value);
  enum?: readonly Value[];

  /** String constraints and normalizers. */
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp | string;
  format?: StringFormat;
  trim?: boolean;
  lowercase?: boolean;
  uppercase?: boolean;

  /** Number and integer constraints. */
  min?: number;
  max?: number;
  multipleOf?: number;
  finite?: boolean;

  /** Array constraints. */
  items?: FieldRule;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;

  /** Nested object validation. */
  schema?: PayloadSchema;
  unknownFields?: UnknownFieldsMode;

  /** Per-field coercion overrides the global option. */
  coerce?: boolean;
  validate?: CustomValidator<Value>;
  transform?: ValueTransformer<Value>;

  /** One message for every failure or messages keyed by error code. */
  message?: string | Partial<Record<ValidationErrorCode, string>>;
}

export type PayloadSchema = Record<string, FieldRule<any>>;

export interface ValidationError {
  field: string;
  code: ValidationErrorCode;
  message: string;
  expected?: string;
  received?: string;
}

export interface GuardOptions {
  /** How keys not present in the schema are handled. Defaults to `reject`. */
  unknownFields?: UnknownFieldsMode;
  /** Stop after the first error. Defaults to `false`. */
  abortEarly?: boolean;
  /** Coerce safe primitive values before validating. Defaults to `false`. */
  coerce?: boolean;
  /** Limit recursive schemas. Defaults to 32. */
  maxDepth?: number;
  /** Cap returned errors. Defaults to unlimited. */
  maxErrors?: number;
  /** Rewrite the final human-readable message while preserving error metadata. */
  errorMap?: (error: Readonly<ValidationError>) => string;
}

type RuleBaseValue<Rule extends FieldRule> =
  Rule extends { readonly enum: readonly (infer EnumValue)[] }
    ? EnumValue
    : Rule extends { readonly type: "string" }
      ? string
      : Rule extends { readonly type: "number" | "integer" }
        ? number
        : Rule extends { readonly type: "boolean" }
          ? boolean
          : Rule extends { readonly type: "array" }
            ? Rule extends { readonly items: infer Item extends FieldRule }
              ? InferField<Item>[]
              : unknown[]
            : Rule extends { readonly type: "object" }
              ? Rule extends {
                  readonly schema: infer Schema extends PayloadSchema;
                }
                ? InferPayload<Schema>
                : Record<string, unknown>
              : Rule extends { readonly type: "null" }
                ? null
                : unknown;

export type InferField<Rule extends FieldRule> =
  Rule extends { readonly nullable: true }
    ? RuleBaseValue<Rule> | null
    : RuleBaseValue<Rule>;

type RequiredSchemaKeys<Schema extends PayloadSchema> = {
  [Key in keyof Schema]-?: Schema[Key] extends { readonly required: true }
    ? Key
    : Schema[Key] extends { readonly default: unknown }
      ? Key
      : never;
}[keyof Schema];

type OptionalSchemaKeys<Schema extends PayloadSchema> = Exclude<
  keyof Schema,
  RequiredSchemaKeys<Schema>
>;

export type InferPayload<Schema extends PayloadSchema> = {
  [Key in RequiredSchemaKeys<Schema>]: InferField<Schema[Key]>;
} & {
  [Key in OptionalSchemaKeys<Schema>]?: InferField<Schema[Key]>;
};

export interface GuardSuccess<Data = Record<string, unknown>> {
  valid: true;
  data: Data;
  errors: [];
}

export interface GuardFailure {
  valid: false;
  data: null;
  errors: ValidationError[];
}

export type GuardResult<Data = Record<string, unknown>> =
  | GuardSuccess<Data>
  | GuardFailure;

export type CompiledGuard<Schema extends PayloadSchema> = (
  payload: unknown,
  options?: GuardOptions,
) => GuardResult<InferPayload<Schema>>;

import type {
  CompiledGuard,
  FieldRule,
  GuardOptions,
  GuardResult,
  InferPayload,
  PayloadSchema,
  StringFormat,
  UnknownFieldsMode,
  ValidationContext,
  ValidationError,
  ValidationErrorCode,
} from "./types.js";

const unsafeKeys = new Set(["__proto__", "prototype", "constructor"]);
const supportedFieldTypes = new Set([
  "string",
  "number",
  "integer",
  "boolean",
  "array",
  "object",
  "null",
  "any",
]);
const supportedFormats = new Set([
  "email",
  "url",
  "uuid",
  "iso-date",
  "iso-datetime",
]);
const supportedUnknownFieldsModes = new Set(["reject", "strip", "preserve"]);

interface NormalizedOptions {
  unknownFields: UnknownFieldsMode;
  abortEarly: boolean;
  coerce: boolean;
  maxDepth: number;
  maxErrors: number;
  errorMap?: GuardOptions["errorMap"];
}

interface ValidationState {
  errors: ValidationError[];
  options: NormalizedOptions;
  root: unknown;
  ancestors: WeakSet<object>;
}

interface CheckedValue {
  ok: boolean;
  value?: unknown;
}

function hasOwn(value: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function getValueType(value: unknown): string {
  if (Array.isArray(value)) {
    return "array";
  }

  if (value === null) {
    return "null";
  }

  return typeof value;
}

function schemaError(path: string, message: string): never {
  throw new TypeError(`Invalid schema at ${path}: ${message}`);
}

function assertNonNegativeInteger(
  value: unknown,
  option: string,
  path: string,
): void {
  if (value !== undefined && (!Number.isInteger(value) || (value as number) < 0)) {
    schemaError(path, `${option} must be a non-negative integer`);
  }
}

function validateRuleConfiguration(
  input: unknown,
  path: string,
  ancestors: WeakSet<object>,
): void {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    schemaError(path, "a field rule must be an object");
  }

  if (ancestors.has(input)) {
    schemaError(path, "field rules cannot contain circular references");
  }

  ancestors.add(input);

  const rule = input as FieldRule;
  if (!supportedFieldTypes.has(rule.type)) {
    schemaError(path, `unsupported field type ${JSON.stringify(rule.type)}`);
  }

  for (const [name, value] of [
    ["required", rule.required],
    ["nullable", rule.nullable],
    ["coerce", rule.coerce],
    ["trim", rule.trim],
    ["lowercase", rule.lowercase],
    ["uppercase", rule.uppercase],
    ["finite", rule.finite],
    ["uniqueItems", rule.uniqueItems],
  ] as const) {
    if (value !== undefined && typeof value !== "boolean") {
      schemaError(path, `${name} must be a boolean`);
    }
  }

  if (rule.enum !== undefined && !Array.isArray(rule.enum)) {
    schemaError(path, "enum must be an array");
  }

  if (
    rule.message !== undefined &&
    typeof rule.message !== "string" &&
    (typeof rule.message !== "object" || rule.message === null)
  ) {
    schemaError(path, "message must be a string or error-code map");
  }

  if (
    rule.validate !== undefined &&
    typeof rule.validate !== "function"
  ) {
    schemaError(path, "validate must be a function");
  }

  if (
    rule.transform !== undefined &&
    typeof rule.transform !== "function"
  ) {
    schemaError(path, "transform must be a function");
  }

  const hasStringOptions =
    rule.minLength !== undefined ||
    rule.maxLength !== undefined ||
    rule.pattern !== undefined ||
    rule.format !== undefined ||
    rule.trim !== undefined ||
    rule.lowercase !== undefined ||
    rule.uppercase !== undefined;

  if (hasStringOptions && rule.type !== "string") {
    schemaError(path, "string options require type \"string\"");
  }

  assertNonNegativeInteger(rule.minLength, "minLength", path);
  assertNonNegativeInteger(rule.maxLength, "maxLength", path);
  if (
    rule.minLength !== undefined &&
    rule.maxLength !== undefined &&
    rule.minLength > rule.maxLength
  ) {
    schemaError(path, "minLength cannot be greater than maxLength");
  }

  if (
    rule.pattern !== undefined &&
    typeof rule.pattern !== "string" &&
    !(rule.pattern instanceof RegExp)
  ) {
    schemaError(path, "pattern must be a RegExp or string");
  }

  if (typeof rule.pattern === "string") {
    try {
      new RegExp(rule.pattern);
    } catch {
      schemaError(path, "pattern must be a valid regular expression");
    }
  }

  if (rule.format !== undefined && !supportedFormats.has(rule.format)) {
    schemaError(path, `unsupported string format ${JSON.stringify(rule.format)}`);
  }

  if (rule.lowercase && rule.uppercase) {
    schemaError(path, "lowercase and uppercase cannot both be enabled");
  }

  const hasNumberOptions =
    rule.min !== undefined ||
    rule.max !== undefined ||
    rule.multipleOf !== undefined ||
    rule.finite !== undefined;

  if (
    hasNumberOptions &&
    rule.type !== "number" &&
    rule.type !== "integer"
  ) {
    schemaError(path, "number options require type \"number\" or \"integer\"");
  }

  for (const [name, value] of [
    ["min", rule.min],
    ["max", rule.max],
  ] as const) {
    if (value !== undefined && !Number.isFinite(value)) {
      schemaError(path, `${name} must be a finite number`);
    }
  }

  if (rule.min !== undefined && rule.max !== undefined && rule.min > rule.max) {
    schemaError(path, "min cannot be greater than max");
  }

  if (
    rule.multipleOf !== undefined &&
    (!Number.isFinite(rule.multipleOf) || rule.multipleOf === 0)
  ) {
    schemaError(path, "multipleOf must be a non-zero finite number");
  }

  const hasArrayOptions =
    rule.items !== undefined ||
    rule.minItems !== undefined ||
    rule.maxItems !== undefined ||
    rule.uniqueItems !== undefined;

  if (hasArrayOptions && rule.type !== "array") {
    schemaError(path, "array options require type \"array\"");
  }

  assertNonNegativeInteger(rule.minItems, "minItems", path);
  assertNonNegativeInteger(rule.maxItems, "maxItems", path);
  if (
    rule.minItems !== undefined &&
    rule.maxItems !== undefined &&
    rule.minItems > rule.maxItems
  ) {
    schemaError(path, "minItems cannot be greater than maxItems");
  }

  if (rule.items !== undefined) {
    validateRuleConfiguration(rule.items, `${path}.items`, ancestors);
  }

  if (
    (rule.schema !== undefined || rule.unknownFields !== undefined) &&
    rule.type !== "object"
  ) {
    schemaError(path, "object options require type \"object\"");
  }

  if (
    rule.unknownFields !== undefined &&
    !supportedUnknownFieldsModes.has(rule.unknownFields)
  ) {
    schemaError(path, "unknownFields must be reject, strip, or preserve");
  }

  if (rule.schema !== undefined) {
    validateSchemaConfiguration(rule.schema, `${path}.schema`, ancestors);
  }

  ancestors.delete(input);
}

function validateSchemaConfiguration(
  input: unknown,
  path = "$schema",
  ancestors = new WeakSet<object>(),
): void {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    schemaError(path, "schema must be an object");
  }

  if (ancestors.has(input)) {
    schemaError(path, "schema cannot contain circular references");
  }

  ancestors.add(input);
  for (const [field, rule] of Object.entries(input)) {
    if (unsafeKeys.has(field)) {
      schemaError(`${path}.${field}`, "unsafe field names are not allowed");
    }
    validateRuleConfiguration(rule, `${path}.${field}`, ancestors);
  }
  ancestors.delete(input);
}

function normalizeOptions(options: GuardOptions = {}): NormalizedOptions {
  const maxDepth = options.maxDepth ?? 32;
  const maxErrors = options.maxErrors ?? Number.POSITIVE_INFINITY;
  const unknownFields = options.unknownFields ?? "reject";

  if (!supportedUnknownFieldsModes.has(unknownFields)) {
    throw new TypeError("unknownFields must be reject, strip, or preserve");
  }

  if (
    options.abortEarly !== undefined &&
    typeof options.abortEarly !== "boolean"
  ) {
    throw new TypeError("abortEarly must be a boolean");
  }

  if (options.coerce !== undefined && typeof options.coerce !== "boolean") {
    throw new TypeError("coerce must be a boolean");
  }

  if (options.errorMap !== undefined && typeof options.errorMap !== "function") {
    throw new TypeError("errorMap must be a function");
  }

  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new TypeError("maxDepth must be a non-negative integer");
  }

  if (
    !(maxErrors > 0) ||
    (!Number.isInteger(maxErrors) && maxErrors !== Number.POSITIVE_INFINITY)
  ) {
    throw new TypeError("maxErrors must be a positive integer");
  }

  return {
    unknownFields,
    abortEarly: options.abortEarly ?? false,
    coerce: options.coerce ?? false,
    maxDepth,
    maxErrors,
    errorMap: options.errorMap,
  };
}

function shouldStop(state: ValidationState): boolean {
  return (
    state.errors.length >= state.options.maxErrors ||
    (state.options.abortEarly && state.errors.length > 0)
  );
}

function ruleMessage(
  rule: FieldRule | undefined,
  code: ValidationErrorCode,
  fallback: string,
): string {
  if (typeof rule?.message === "string") {
    return rule.message;
  }

  return rule?.message?.[code] ?? fallback;
}

function addError(
  state: ValidationState,
  rule: FieldRule | undefined,
  error: ValidationError,
): void {
  if (shouldStop(state)) {
    return;
  }

  const withRuleMessage = {
    ...error,
    message: ruleMessage(rule, error.code, error.message),
  };

  const message = state.options.errorMap?.(withRuleMessage);
  state.errors.push(message ? { ...withRuleMessage, message } : withRuleMessage);
}

function setSafe(
  target: Record<string, unknown>,
  key: string,
  value: unknown,
): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  });
}

function matchesType(value: unknown, type: FieldRule["type"]): boolean {
  switch (type) {
    case "any":
      return true;
    case "null":
      return value === null;
    case "array":
      return Array.isArray(value);
    case "object":
      return typeof value === "object" && value !== null && !Array.isArray(value);
    case "integer":
      return typeof value === "number" && Number.isInteger(value);
    default:
      return typeof value === type;
  }
}

function expectedTypeMessage(path: string, type: FieldRule["type"]): string {
  const article = type === "integer" || type === "object" ? "an" : "a";
  return `${path} must be ${article} ${type}`;
}

function coerceValue(value: unknown, type: FieldRule["type"]): unknown {
  if (
    type === "string" &&
    (typeof value === "number" || typeof value === "boolean")
  ) {
    return String(value);
  }

  if ((type === "number" || type === "integer") && typeof value === "string") {
    const input = value.trim();
    if (input !== "") {
      const number = Number(input);
      if (
        Number.isFinite(number) &&
        (type !== "integer" || Number.isInteger(number))
      ) {
        return number;
      }
    }
  }

  if (type === "boolean" && typeof value === "string") {
    if (value.toLowerCase() === "true") {
      return true;
    }
    if (value.toLowerCase() === "false") {
      return false;
    }
  }

  return value;
}

function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) &&
    date.getUTCDate() === Number(match[3])
  );
}

function matchesFormat(value: string, format: StringFormat): boolean {
  switch (format) {
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    case "url":
      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    case "uuid":
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      );
    case "iso-date":
      return isValidIsoDate(value);
    case "iso-datetime": {
      const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|([+-])(\d{2}):(\d{2}))$/.exec(
        value,
      );
      if (!match || !isValidIsoDate(match[1])) {
        return false;
      }

      const offsetHours = match[6] === undefined ? 0 : Number(match[6]);
      const offsetMinutes = match[7] === undefined ? 0 : Number(match[7]);
      return (
        Number(match[2]) <= 23 &&
        Number(match[3]) <= 59 &&
        Number(match[4]) <= 59 &&
        offsetHours <= 23 &&
        offsetMinutes <= 59 &&
        !Number.isNaN(Date.parse(value))
      );
    }
  }
}

function stableKey(value: unknown, seen = new WeakSet<object>()): string {
  if (value === null || typeof value !== "object") {
    return `${typeof value}:${String(value)}`;
  }

  if (seen.has(value)) {
    return "[circular]";
  }

  seen.add(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableKey(item, seen)).join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableKey(record[key], seen)}`)
    .join(",")}}`;
}

function validateUniqueItems(
  value: unknown[],
  rule: FieldRule,
  path: string,
  state: ValidationState,
): void {
  if (!rule.uniqueItems) {
    return;
  }

  const seen = new Set<string>();
  for (const item of value) {
    const key = stableKey(item);
    if (seen.has(key)) {
      addError(state, rule, {
        field: path,
        code: "UNIQUE_ITEMS",
        message: `${path} must contain unique items`,
      });
      return;
    }
    seen.add(key);
  }
}

function validateString(
  value: string,
  rule: FieldRule,
  path: string,
  state: ValidationState,
): void {
  if (rule.minLength !== undefined && value.length < rule.minLength) {
    addError(state, rule, {
      field: path,
      code: "MIN_LENGTH",
      message: `${path} must contain at least ${rule.minLength} characters`,
    });
  }

  if (rule.maxLength !== undefined && value.length > rule.maxLength) {
    addError(state, rule, {
      field: path,
      code: "MAX_LENGTH",
      message: `${path} must contain at most ${rule.maxLength} characters`,
    });
  }

  if (rule.pattern !== undefined && !shouldStop(state)) {
    let pattern: RegExp;
    try {
      pattern =
        typeof rule.pattern === "string"
          ? new RegExp(rule.pattern)
          : rule.pattern;
      pattern.lastIndex = 0;
    } catch {
      throw new TypeError(`Invalid regular expression configured for ${path}`);
    }

    if (!pattern.test(value)) {
      addError(state, rule, {
        field: path,
        code: "PATTERN_MISMATCH",
        message: `${path} does not match the required pattern`,
      });
    }
  }

  if (rule.format !== undefined && !matchesFormat(value, rule.format)) {
    addError(state, rule, {
      field: path,
      code: "INVALID_FORMAT",
      expected: rule.format,
      received: "string",
      message: `${path} must be a valid ${rule.format}`,
    });
  }
}

function validateNumber(
  value: number,
  rule: FieldRule,
  path: string,
  state: ValidationState,
): void {
  if (rule.finite !== false && !Number.isFinite(value)) {
    addError(state, rule, {
      field: path,
      code: "NOT_FINITE",
      message: `${path} must be a finite number`,
    });
    return;
  }

  if (rule.min !== undefined && value < rule.min) {
    addError(state, rule, {
      field: path,
      code: "MINIMUM",
      message: `${path} must be greater than or equal to ${rule.min}`,
    });
  }

  if (rule.max !== undefined && value > rule.max) {
    addError(state, rule, {
      field: path,
      code: "MAXIMUM",
      message: `${path} must be less than or equal to ${rule.max}`,
    });
  }

  if (rule.multipleOf !== undefined) {
    if (!Number.isFinite(rule.multipleOf) || rule.multipleOf === 0) {
      throw new TypeError(`multipleOf for ${path} must be a non-zero finite number`);
    }

    const quotient = value / rule.multipleOf;
    const tolerance = Number.EPSILON * Math.max(1, Math.abs(quotient)) * 10;
    if (Math.abs(quotient - Math.round(quotient)) > tolerance) {
      addError(state, rule, {
        field: path,
        code: "MULTIPLE_OF",
        message: `${path} must be a multiple of ${rule.multipleOf}`,
      });
    }
  }
}

function validateArray(
  value: unknown[],
  rule: FieldRule,
  path: string,
  state: ValidationState,
  depth: number,
): CheckedValue {
  if (rule.minItems !== undefined && value.length < rule.minItems) {
    addError(state, rule, {
      field: path,
      code: "MIN_ITEMS",
      message: `${path} must contain at least ${rule.minItems} items`,
    });
  }

  if (rule.maxItems !== undefined && value.length > rule.maxItems) {
    addError(state, rule, {
      field: path,
      code: "MAX_ITEMS",
      message: `${path} must contain at most ${rule.maxItems} items`,
    });
  }

  if (!rule.items || shouldStop(state)) {
    validateUniqueItems(value, rule, path, state);
    return { ok: true, value };
  }

  if (state.ancestors.has(value)) {
    addError(state, rule, {
      field: path,
      code: "CIRCULAR_REFERENCE",
      message: `${path} contains a circular reference`,
    });
    return { ok: false };
  }

  state.ancestors.add(value);
  const output: unknown[] = [];
  let ok = true;

  for (let index = 0; index < value.length && !shouldStop(state); index += 1) {
    const checked = validateRule(
      value[index],
      rule.items,
      `${path}[${index}]`,
      value,
      state,
      depth + 1,
    );
    ok = checked.ok && ok;
    output.push(checked.value);
  }

  state.ancestors.delete(value);
  validateUniqueItems(output, rule, path, state);
  return { ok, value: output };
}

function validateObject(
  value: Record<string, unknown>,
  schema: PayloadSchema,
  pathPrefix: string,
  state: ValidationState,
  depth: number,
  unknownFields: UnknownFieldsMode,
): Record<string, unknown> {
  const output: Record<string, unknown> = {};

  for (const [field, rule] of Object.entries(schema)) {
    if (shouldStop(state)) {
      break;
    }

    const path = pathPrefix ? `${pathPrefix}.${field}` : field;
    const exists = hasOwn(value, field);
    let input = value[field];

    if (unsafeKeys.has(field) && exists) {
      addError(state, rule, {
        field: path,
        code: "UNSAFE_KEY",
        message: `${path} is not allowed for security reasons`,
      });
      continue;
    }

    if (input === undefined && hasOwn(rule, "default")) {
      try {
        input =
          typeof rule.default === "function" ? rule.default() : rule.default;
      } catch {
        addError(state, rule, {
          field: path,
          code: "DEFAULT_FAILED",
          message: `${path} default value could not be created`,
        });
        continue;
      }
    }

    if (input === undefined) {
      if (rule.required) {
        addError(state, rule, {
          field: path,
          code: "REQUIRED_FIELD",
          message: `${path} is required`,
        });
      } else if (exists) {
        setSafe(output, field, undefined);
      }
      continue;
    }

    const checked = validateRule(input, rule, path, value, state, depth);
    if (checked.ok) {
      setSafe(output, field, checked.value);
    }
  }

  for (const field of Object.keys(value)) {
    if (shouldStop(state)) {
      break;
    }

    const path = pathPrefix ? `${pathPrefix}.${field}` : field;
    if (unsafeKeys.has(field)) {
      if (!hasOwn(schema, field)) {
        addError(state, undefined, {
          field: path,
          code: "UNSAFE_KEY",
          message: `${path} is not allowed for security reasons`,
        });
      }
      continue;
    }

    if (!hasOwn(schema, field)) {
      if (unknownFields === "reject") {
        addError(state, undefined, {
          field: path,
          code: "UNKNOWN_FIELD",
          message: `${path} is not allowed`,
        });
      } else if (unknownFields === "preserve") {
        setSafe(output, field, value[field]);
      }
    }
  }

  return output;
}

function validateRule(
  rawValue: unknown,
  rule: FieldRule,
  path: string,
  parent: unknown,
  state: ValidationState,
  depth: number,
): CheckedValue {
  if (depth > state.options.maxDepth) {
    addError(state, rule, {
      field: path,
      code: "MAX_DEPTH",
      message: `${path} exceeds the maximum validation depth`,
    });
    return { ok: false };
  }

  if (rawValue === null && rule.nullable) {
    return { ok: true, value: null };
  }

  const context: ValidationContext = { path, root: state.root, parent };
  let value = rawValue;

  if (rule.coerce ?? state.options.coerce) {
    value = coerceValue(value, rule.type);
  }

  if (typeof value === "string") {
    let normalized = value;
    if (rule.trim) {
      normalized = normalized.trim();
    }
    if (rule.lowercase) {
      normalized = normalized.toLowerCase();
    }
    if (rule.uppercase) {
      normalized = normalized.toUpperCase();
    }
    value = normalized;
  }

  if (rule.transform) {
    try {
      value = rule.transform(value, context);
    } catch {
      addError(state, rule, {
        field: path,
        code: "TRANSFORM_FAILED",
        message: `${path} could not be transformed`,
      });
      return { ok: false };
    }
  }

  if (!matchesType(value, rule.type)) {
    addError(state, rule, {
      field: path,
      code: "INVALID_TYPE",
      expected: rule.type,
      received: getValueType(value),
      message: expectedTypeMessage(path, rule.type),
    });
    return { ok: false };
  }

  const errorsBefore = state.errors.length;

  if (rule.enum && !rule.enum.some((allowed) => Object.is(allowed, value))) {
    addError(state, rule, {
      field: path,
      code: "INVALID_ENUM",
      message: `${path} must be one of the allowed values`,
    });
  }

  if (typeof value === "string" && !shouldStop(state)) {
    validateString(value, rule, path, state);
  }

  if (typeof value === "number" && !shouldStop(state)) {
    validateNumber(value, rule, path, state);
  }

  if (Array.isArray(value) && !shouldStop(state)) {
    const checked = validateArray(value, rule, path, state, depth);
    value = checked.value;
  }

  if (
    rule.type === "object" &&
    rule.schema &&
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !shouldStop(state)
  ) {
    if (state.ancestors.has(value)) {
      addError(state, rule, {
        field: path,
        code: "CIRCULAR_REFERENCE",
        message: `${path} contains a circular reference`,
      });
    } else {
      const nestedInput = value as Record<string, unknown>;
      state.ancestors.add(nestedInput);
      value = validateObject(
        nestedInput,
        rule.schema,
        path,
        state,
        depth + 1,
        rule.unknownFields ?? state.options.unknownFields,
      );
      state.ancestors.delete(nestedInput);
    }
  }

  if (rule.validate && !shouldStop(state)) {
    try {
      const result = rule.validate(value, context);
      if (result !== true) {
        addError(state, rule, {
          field: path,
          code: "CUSTOM_VALIDATION",
          message:
            typeof result === "string"
              ? result
              : `${path} failed custom validation`,
        });
      }
    } catch {
      addError(state, rule, {
        field: path,
        code: "CUSTOM_VALIDATION",
        message: `${path} failed custom validation`,
      });
    }
  }

  return { ok: state.errors.length === errorsBefore, value };
}

function runGuard<const Schema extends PayloadSchema>(
  payload: unknown,
  schema: Schema,
  options: GuardOptions = {},
): GuardResult<InferPayload<Schema>> {
  const normalizedOptions = normalizeOptions(options);

  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    let error: ValidationError = {
      field: "$payload",
      code: "INVALID_PAYLOAD",
      message: "Payload must be an object",
    };
    const message = normalizedOptions.errorMap?.(error);
    if (message) {
      error = { ...error, message };
    }

    return { valid: false, data: null, errors: [error] };
  }

  const state: ValidationState = {
    errors: [],
    options: normalizedOptions,
    root: payload,
    ancestors: new WeakSet([payload]),
  };

  const data = validateObject(
    payload as Record<string, unknown>,
    schema,
    "",
    state,
    0,
    normalizedOptions.unknownFields,
  );

  if (state.errors.length > 0) {
    return { valid: false, data: null, errors: state.errors };
  }

  return {
    valid: true,
    data: data as InferPayload<Schema>,
    errors: [],
  };
}

export function guardPayload<const Schema extends PayloadSchema>(
  payload: unknown,
  schema: Schema,
  options: GuardOptions = {},
): GuardResult<InferPayload<Schema>> {
  validateSchemaConfiguration(schema);
  return runGuard(payload, schema, options);
}

export function createPayloadGuard<const Schema extends PayloadSchema>(
  schema: Schema,
  options: GuardOptions = {},
): CompiledGuard<Schema> {
  validateSchemaConfiguration(schema);
  normalizeOptions(options);
  return (payload, overrides = {}) =>
    runGuard(payload, schema, { ...options, ...overrides });
}

export function defineSchema<const Schema extends PayloadSchema>(
  schema: Schema,
): Schema {
  validateSchemaConfiguration(schema);
  return schema;
}

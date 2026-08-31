import test from "node:test";
import assert from "node:assert/strict";
import {
  assertPayload,
  createPayloadGuard,
  guardPayload,
  PayloadValidationError
} from "../dist/index.js";

const schema = {
  name: {
    type: "string",
    required: true
  },

  email: {
    type: "string",
    required: true
  },

  age: {
    type: "number",
    required: true
  }
};

test("accepts a valid payload", () => {
  const payload = {
    name: "John Doe",
    email: "john@example.com",
    age: 25
  };

  const result = guardPayload(payload, schema);

  assert.equal(result.valid, true);
  assert.deepEqual(result.data, payload);
  assert.deepEqual(result.errors, []);
});

test("rejects missing required fields", () => {
  const payload = {
    name: "John Doe"
  };

  const result = guardPayload(payload, schema);

  assert.equal(result.valid, false);
  assert.equal(result.data, null);

  assert.deepEqual(result.errors, [
    {
      field: "email",
      code: "REQUIRED_FIELD",
      message: "email is required"
    },
    {
      field: "age",
      code: "REQUIRED_FIELD",
      message: "age is required"
    }
  ]);
});

test("rejects fields with incorrect types", () => {
  const payload = {
    name: 123,
    email: "john@example.com",
    age: "25"
  };

  const result = guardPayload(payload, schema);

  assert.equal(result.valid, false);

  assert.deepEqual(result.errors, [
    {
      field: "name",
      code: "INVALID_TYPE",
      expected: "string",
      received: "number",
      message: "name must be a string"
    },
    {
      field: "age",
      code: "INVALID_TYPE",
      expected: "number",
      received: "string",
      message: "age must be a number"
    }
  ]);
});

test("rejects unknown fields", () => {
  const payload = {
    name: "John Doe",
    email: "john@example.com",
    age: 25,
    isAdmin: true
  };

  const result = guardPayload(payload, schema);

  assert.equal(result.valid, false);

  assert.deepEqual(result.errors, [
    {
      field: "isAdmin",
      code: "UNKNOWN_FIELD",
      message: "isAdmin is not allowed"
    }
  ]);
});

test("rejects null payload", () => {
  const result = guardPayload(null, schema);

  assert.equal(result.valid, false);

  assert.deepEqual(result.errors, [
    {
      field: "$payload",
      code: "INVALID_PAYLOAD",
      message: "Payload must be an object"
    }
  ]);
});

test("rejects array as root payload", () => {
  const result = guardPayload([], schema);

  assert.equal(result.valid, false);

  assert.deepEqual(result.errors, [
    {
      field: "$payload",
      code: "INVALID_PAYLOAD",
      message: "Payload must be an object"
    }
  ]);
});

test("supports boolean, array and object types", () => {
  const customSchema = {
    active: {
      type: "boolean",
      required: true
    },

    tags: {
      type: "array",
      required: true
    },

    profile: {
      type: "object",
      required: true
    }
  };

  const payload = {
    active: true,
    tags: ["node", "typescript"],
    profile: {
      role: "user"
    }
  };

  const result = guardPayload(payload, customSchema);

  assert.equal(result.valid, true);
  assert.deepEqual(result.data, payload);
});

test("validates and normalizes advanced string rules", () => {
  const result = guardPayload(
    {
      email: "  HELLO@EXAMPLE.COM ",
      username: "api_guard"
    },
    {
      email: {
        type: "string",
        required: true,
        trim: true,
        lowercase: true,
        format: "email"
      },
      username: {
        type: "string",
        minLength: 3,
        maxLength: 20,
        pattern: "^[a-z_]+$"
      }
    }
  );

  assert.equal(result.valid, true);
  assert.equal(result.data.email, "hello@example.com");
});

test("reports string format and length failures", () => {
  const result = guardPayload(
    { email: "bad", code: "AB" },
    {
      email: { type: "string", format: "email" },
      code: { type: "string", minLength: 3, pattern: "^[0-9]+$" }
    }
  );

  assert.equal(result.valid, false);
  assert.deepEqual(
    result.errors.map(({ field, code }) => ({ field, code })),
    [
      { field: "email", code: "INVALID_FORMAT" },
      { field: "code", code: "MIN_LENGTH" },
      { field: "code", code: "PATTERN_MISMATCH" }
    ]
  );
});

test("supports nested object schemas with precise error paths", () => {
  const result = guardPayload(
    {
      profile: {
        displayName: "A",
        address: { zip: "not-a-number" },
        leaked: true
      }
    },
    {
      profile: {
        type: "object",
        required: true,
        schema: {
          displayName: { type: "string", minLength: 2 },
          address: {
            type: "object",
            schema: {
              zip: { type: "integer" }
            }
          }
        }
      }
    }
  );

  assert.equal(result.valid, false);
  assert.deepEqual(
    result.errors.map(({ field, code }) => ({ field, code })),
    [
      { field: "profile.displayName", code: "MIN_LENGTH" },
      { field: "profile.address.zip", code: "INVALID_TYPE" },
      { field: "profile.leaked", code: "UNKNOWN_FIELD" }
    ]
  );
});

test("validates and transforms array items", () => {
  const result = guardPayload(
    { tags: [" Node ", "TypeScript"] },
    {
      tags: {
        type: "array",
        required: true,
        minItems: 1,
        maxItems: 3,
        uniqueItems: true,
        items: { type: "string", trim: true, lowercase: true }
      }
    }
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.data.tags, ["node", "typescript"]);
});

test("supports number constraints, integer validation and opt-in coercion", () => {
  const result = guardPayload(
    { quantity: "6", ratio: 0.5 },
    {
      quantity: {
        type: "integer",
        required: true,
        min: 2,
        max: 10,
        multipleOf: 2
      },
      ratio: { type: "number", min: 0, max: 1 }
    },
    { coerce: true }
  );

  assert.equal(result.valid, true);
  assert.equal(result.data.quantity, 6);
});

test("reports numeric and array constraint failures", () => {
  const result = guardPayload(
    { score: 11, step: 0.3, tags: ["same", "same", 3] },
    {
      score: { type: "number", min: 0, max: 10 },
      step: { type: "number", multipleOf: 0.2 },
      tags: {
        type: "array",
        minItems: 4,
        uniqueItems: true,
        items: { type: "string" }
      }
    }
  );

  assert.equal(result.valid, false);
  assert.deepEqual(
    result.errors.map(({ field, code }) => ({ field, code })),
    [
      { field: "score", code: "MAXIMUM" },
      { field: "step", code: "MULTIPLE_OF" },
      { field: "tags", code: "MIN_ITEMS" },
      { field: "tags[2]", code: "INVALID_TYPE" },
      { field: "tags", code: "UNIQUE_ITEMS" }
    ]
  );
});

test("checks array uniqueness after item normalization", () => {
  const result = guardPayload(
    { tags: [" Node ", "node"] },
    {
      tags: {
        type: "array",
        uniqueItems: true,
        items: { type: "string", trim: true, lowercase: true }
      }
    }
  );

  assert.equal(result.valid, false);
  assert.equal(result.errors[0].code, "UNIQUE_ITEMS");
});

test("validates URL, UUID, ISO date and ISO datetime formats", () => {
  const valid = guardPayload(
    {
      site: "https://example.com/docs",
      id: "550e8400-e29b-41d4-a716-446655440000",
      date: "2026-08-31",
      timestamp: "2026-08-31T12:30:00Z"
    },
    {
      site: { type: "string", format: "url" },
      id: { type: "string", format: "uuid" },
      date: { type: "string", format: "iso-date" },
      timestamp: { type: "string", format: "iso-datetime" }
    }
  );
  assert.equal(valid.valid, true);

  const invalidDate = guardPayload(
    { date: "2026-02-30" },
    { date: { type: "string", format: "iso-date" } }
  );
  assert.equal(invalidDate.valid, false);
  assert.equal(invalidDate.errors[0].code, "INVALID_FORMAT");

  const invalidTimestamp = guardPayload(
    { timestamp: "2026-02-30T25:00:00Z" },
    { timestamp: { type: "string", format: "iso-datetime" } }
  );
  assert.equal(invalidTimestamp.valid, false);
  assert.equal(invalidTimestamp.errors[0].code, "INVALID_FORMAT");
});

test("supports enums, nullable values and generated defaults", () => {
  const result = guardPayload(
    { role: "admin", nickname: null },
    {
      role: { type: "string", enum: ["user", "admin"], required: true },
      nickname: { type: "string", nullable: true },
      active: { type: "boolean", default: true },
      requestId: { type: "string", default: () => "req-123" }
    }
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.data, {
    role: "admin",
    nickname: null,
    active: true,
    requestId: "req-123"
  });
});

test("can strip or preserve unknown fields", () => {
  const schema = { name: { type: "string", required: true } };
  const payload = { name: "Ada", extra: true };

  const stripped = guardPayload(payload, schema, { unknownFields: "strip" });
  assert.equal(stripped.valid, true);
  assert.deepEqual(stripped.data, { name: "Ada" });

  const preserved = guardPayload(payload, schema, {
    unknownFields: "preserve"
  });
  assert.equal(preserved.valid, true);
  assert.deepEqual(preserved.data, payload);
});

test("supports custom validators, transforms and field messages", () => {
  const result = guardPayload(
    { slug: "  API Payload Guard  ", answer: 41 },
    {
      slug: {
        type: "string",
        transform: value => value.trim().toLowerCase().replaceAll(" ", "-")
      },
      answer: {
        type: "number",
        validate: value => value === 42 || "answer must be 42",
        message: { CUSTOM_VALIDATION: "The answer is incorrect" }
      }
    }
  );

  assert.equal(result.valid, false);
  assert.equal(result.errors[0].message, "The answer is incorrect");
});

test("supports abortEarly, maxErrors and global error mapping", () => {
  const schema = {
    first: { type: "string", required: true },
    second: { type: "string", required: true }
  };

  const early = guardPayload({}, schema, { abortEarly: true });
  assert.equal(early.errors.length, 1);

  const capped = guardPayload({}, schema, {
    maxErrors: 1,
    errorMap: error => `[${error.code}] ${error.field}`
  });
  assert.equal(capped.errors.length, 1);
  assert.equal(capped.errors[0].message, "[REQUIRED_FIELD] first");

  assert.throws(
    () => guardPayload({}, schema, { maxErrors: 1.5 }),
    /positive integer/
  );
});

test("creates reusable guards and assertion-style validators", () => {
  const schema = { id: { type: "integer", required: true } };
  const validateId = createPayloadGuard(schema, { coerce: true });

  const compiled = validateId({ id: "7" });
  assert.equal(compiled.valid, true);
  assert.deepEqual(compiled.data, { id: 7 });

  assert.deepEqual(assertPayload({ id: 9 }, schema), { id: 9 });
  assert.throws(
    () => assertPayload({ id: "bad" }, schema),
    error =>
      error instanceof PayloadValidationError &&
      error.code === "PAYLOAD_VALIDATION_FAILED" &&
      error.errors[0].code === "INVALID_TYPE"
  );
});

test("rejects unsafe keys and circular nested payloads", () => {
  const unsafe = guardPayload(
    JSON.parse('{"name":"Ada","__proto__":{"isAdmin":true}}'),
    { name: { type: "string" } },
    { unknownFields: "preserve" }
  );
  assert.equal(unsafe.valid, false);
  assert.equal(unsafe.errors[0].code, "UNSAFE_KEY");

  const circular = {};
  circular.self = circular;
  const circularResult = guardPayload(circular, {
    self: { type: "object", schema: {} }
  });
  assert.equal(circularResult.valid, false);
  assert.equal(circularResult.errors[0].code, "CIRCULAR_REFERENCE");
});

test("fails fast on invalid schema configuration", () => {
  assert.throws(
    () => guardPayload({}, { name: { type: "string", minLength: -1 } }),
    /minLength must be a non-negative integer/
  );
  assert.throws(
    () => guardPayload({}, { age: { type: "number", multipleOf: 0 } }),
    /multipleOf must be a non-zero finite number/
  );
  assert.throws(
    () => guardPayload({}, { tags: { type: "string", minItems: 1 } }),
    /array options require type "array"/
  );

  const circularRule = { type: "array" };
  circularRule.items = circularRule;
  assert.throws(
    () => guardPayload({}, { values: circularRule }),
    /field rules cannot contain circular references/
  );
});

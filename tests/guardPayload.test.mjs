import test from "node:test";
import assert from "node:assert/strict";
import { guardPayload } from "../dist/index.js";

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
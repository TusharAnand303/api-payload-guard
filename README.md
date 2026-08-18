# 🛡️ api-payload-guard

> A lightweight, dependency-free TypeScript utility for validating and protecting API payloads before they reach your application logic.

[![npm version](https://img.shields.io/npm/v/api-payload-guard.svg)](https://www.npmjs.com/package/api-payload-guard)
[![npm downloads](https://img.shields.io/npm/dm/api-payload-guard.svg)](https://www.npmjs.com/package/api-payload-guard)
[![license](https://img.shields.io/npm/l/api-payload-guard.svg)](https://www.npmjs.com/package/api-payload-guard)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

---

## 📖 What is `api-payload-guard`?

`api-payload-guard` is a small and simple utility that validates incoming API payloads against a schema.

It helps protect your application from:

* ❌ Missing required fields
* ❌ Incorrect data types
* ❌ Unexpected properties
* ❌ Invalid payload structures
* ❌ Unwanted data reaching your application logic

Instead of blindly trusting incoming request data:

```js
const user = await User.create(req.body);
```

you can validate it first:

```js
const result = guardPayload(req.body, schema);

if (!result.valid) {
  return res.status(400).json({
    errors: result.errors
  });
}

const user = await User.create(result.data);
```

---

## 🎯 Why use it?

APIs receive data from many different sources:

* 🌐 Web applications
* 📱 Mobile applications
* 🔗 Third-party integrations
* 🤖 Automated clients
* 🧪 API testing tools
* 🪝 Webhooks

You should never assume that incoming data has the structure your application expects.

For example, your API might expect:

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "age": 25
}
```

But receive:

```json
{
  "name": 123,
  "email": "john@example.com",
  "age": "25",
  "isAdmin": true
}
```

`api-payload-guard` catches these problems before the payload reaches your business logic.

---

## 🔄 How It Works

```text
📱 Client
   │
   ▼
📦 Incoming Payload
   │
   ▼
🛡️ api-payload-guard
   │
   ├── ✅ Required fields
   ├── 🔍 Type checking
   ├── 🚫 Unknown fields
   └── 📋 Structured errors
   │
   ▼
✅ Validated Payload
   │
   ▼
⚙️ Application Logic
   │
   ▼
🗄️ Database / Service
```

---

## ✨ Features

* 🪶 **Lightweight** — small package with a focused purpose
* 📦 **Zero runtime dependencies**
* ✅ **Required field validation**
* 🔍 **Type validation**
* 🚫 **Unknown field protection**
* 📋 **Structured validation errors**
* 💙 **Written in TypeScript**
* 🧠 **TypeScript declarations included**
* 🟢 **Node.js ready**
* 🚀 **Easy Express integration**
* 🧩 **Simple schema syntax**
* 🔐 **Designed for API boundary protection**

---

## 📦 Installation

Install with npm:

```bash
npm install api-payload-guard
```

Then import it:

```js
import { guardPayload } from "api-payload-guard";
```

---

# 🚀 Quick Start

Define the structure your API expects:

```js
import { guardPayload } from "api-payload-guard";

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

const payload = {
  name: "John Doe",
  email: "john@example.com",
  age: 25
};

const result = guardPayload(payload, schema);

console.log(result);
```

### ✅ Successful Result

```js
{
  valid: true,
  data: {
    name: "John Doe",
    email: "john@example.com",
    age: 25
  },
  errors: []
}
```

---

# ❌ Invalid Payload Example

Suppose the API receives:

```js
const payload = {
  name: 123,
  email: "john@example.com",
  age: "25",
  isAdmin: true
};
```

Validate it:

```js
const result = guardPayload(payload, schema);
```

The guard returns:

```js
{
  valid: false,
  data: null,
  errors: [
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
    },
    {
      field: "isAdmin",
      code: "UNKNOWN_FIELD",
      message: "isAdmin is not allowed"
    }
  ]
}
```

Your application can now reject the request instead of processing unexpected data.

---

# 🧩 Creating a Schema

A schema describes which fields your API accepts.

```js
const schema = {
  username: {
    type: "string",
    required: true
  },

  age: {
    type: "number"
  },

  active: {
    type: "boolean"
  },

  tags: {
    type: "array"
  },

  profile: {
    type: "object"
  }
};
```

Fields without:

```js
required: true
```

are optional.

---

# 🔍 Supported Types

| Type         | Example                  |
| ------------ | ------------------------ |
| 📝 `string`  | `"John Doe"`             |
| 🔢 `number`  | `25`                     |
| ☑️ `boolean` | `true`                   |
| 📚 `array`   | `["node", "typescript"]` |
| 📦 `object`  | `{ role: "user" }`       |

---

# ✅ Required Field Validation

Use:

```js
required: true
```

when a field must exist.

Example:

```js
const schema = {
  email: {
    type: "string",
    required: true
  }
};
```

Now validate:

```js
const result = guardPayload({}, schema);
```

Because `email` is missing:

```js
{
  valid: false,
  data: null,
  errors: [
    {
      field: "email",
      code: "REQUIRED_FIELD",
      message: "email is required"
    }
  ]
}
```

---

# 🔍 Type Validation

The guard checks whether values match their expected types.

Schema:

```js
const schema = {
  age: {
    type: "number",
    required: true
  }
};
```

Invalid payload:

```js
const payload = {
  age: "25"
};
```

Result:

```js
{
  valid: false,
  data: null,
  errors: [
    {
      field: "age",
      code: "INVALID_TYPE",
      expected: "number",
      received: "string",
      message: "age must be a number"
    }
  ]
}
```

---

# 🚫 Unknown Field Protection

Unexpected properties are rejected automatically.

Suppose your schema only allows:

```js
const schema = {
  username: {
    type: "string",
    required: true
  }
};
```

But someone sends:

```js
const payload = {
  username: "john_doe",
  isAdmin: true
};
```

`isAdmin` isn't defined in your schema.

The guard reports:

```js
{
  field: "isAdmin",
  code: "UNKNOWN_FIELD",
  message: "isAdmin is not allowed"
}
```

This helps prevent unexpected properties from silently entering your application.

---

# 🚀 Express Integration

`api-payload-guard` can be used directly inside an Express route.

Install dependencies:

```bash
npm install express api-payload-guard
```

Example:

```js
import express from "express";
import { guardPayload } from "api-payload-guard";

const app = express();

app.use(express.json());

const userSchema = {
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

app.post("/users", (req, res) => {
  const result = guardPayload(req.body, userSchema);

  if (!result.valid) {
    return res.status(400).json({
      success: false,
      errors: result.errors
    });
  }

  const validatedPayload = result.data;

  return res.status(201).json({
    success: true,
    data: validatedPayload
  });
});

app.listen(3000, () => {
  console.log("🚀 Server running on http://localhost:3000");
});
```

---

# 📘 API Reference

## `guardPayload(payload, schema)`

Validates an incoming payload against a schema.

### 📥 `payload`

The incoming data you want to validate.

For Express applications:

```js
req.body
```

Example:

```js
guardPayload(req.body, schema);
```

### 📐 `schema`

Defines the fields your API accepts and their expected types.

Example:

```js
const schema = {
  name: {
    type: "string",
    required: true
  }
};
```

---

# 📤 Return Value

## ✅ Successful Validation

```js
{
  valid: true,
  data: {
    // validated payload
  },
  errors: []
}
```

You can safely continue using:

```js
result.data
```

## ❌ Failed Validation

```js
{
  valid: false,
  data: null,
  errors: [
    // validation errors
  ]
}
```

You can return these errors directly from your API:

```js
if (!result.valid) {
  return res.status(400).json({
    success: false,
    errors: result.errors
  });
}
```

---

# ⚠️ Error Codes

| Error Code           | Meaning                             |
| -------------------- | ----------------------------------- |
| 📦 `INVALID_PAYLOAD` | Payload is not a valid object       |
| ❗ `REQUIRED_FIELD`   | A required field is missing         |
| 🔍 `INVALID_TYPE`    | A field has an unexpected data type |
| 🚫 `UNKNOWN_FIELD`   | A field isn't defined in the schema |

---

# 💙 TypeScript Support

`api-payload-guard` is written in TypeScript and ships with declaration files.

You don't need to install separate `@types` packages.

```ts
import {
  guardPayload,
  type PayloadSchema
} from "api-payload-guard";

const schema: PayloadSchema = {
  username: {
    type: "string",
    required: true
  },

  age: {
    type: "number"
  }
};

const payload = {
  username: "john_doe",
  age: 25
};

const result = guardPayload(payload, schema);

if (result.valid) {
  console.log(result.data);
} else {
  console.log(result.errors);
}
```

---

# 💡 Common Use Cases

You can use `api-payload-guard` for:

* 🌐 REST API request bodies
* 📝 Form submissions
* 🪝 Webhook payloads
* 🔗 Internal service payloads
* 🚀 Express APIs
* 📦 JSON input
* ⚙️ Backend service boundaries
* 🔐 Protecting application logic from unexpected input

---

# 🆚 Without vs With Payload Guard

### ❌ Without validation

```js
app.post("/users", async (req, res) => {
  const user = await User.create(req.body);

  res.json(user);
});
```

Everything from the client is passed directly into your application.

### ✅ With `api-payload-guard`

```js
app.post("/users", async (req, res) => {
  const result = guardPayload(req.body, userSchema);

  if (!result.valid) {
    return res.status(400).json({
      errors: result.errors
    });
  }

  const user = await User.create(result.data);

  res.json(user);
});
```

Now incoming data must pass your schema before being processed.

---

# 🗺️ Roadmap

Future releases may include:

* 📏 `minLength` and `maxLength`
* 🔢 Number `min` and `max`
* 📧 Email validation
* 🔤 Pattern validation
* 🪆 Nested schemas
* 🛠️ Custom validators
* 🧹 Unknown-field `strip` mode
* 🚀 Express middleware
* ⚡ Additional framework integrations
* 💙 Improved TypeScript type inference

> Roadmap items are planned features and are not part of the current release unless documented elsewhere as available.

---

# 🤝 Contributing

Contributions are welcome! 🎉

You can contribute by:

* 🐛 Reporting bugs
* 💡 Suggesting new features
* 🛠️ Improving the code
* 📖 Improving documentation
* 🧪 Adding test cases

---

# 🔐 Security

`api-payload-guard` helps validate the shape of incoming payloads, but payload validation should be only one layer of your application's security.

Applications should still implement appropriate:

* 🔑 Authentication
* 🛂 Authorization
* 🧼 Data sanitization
* 🚦 Rate limiting
* 🗄️ Database security
* 🔒 HTTPS

---

# 🎯 Design Philosophy

The goal is simple:

> 🛡️ **Guard the API boundary without unnecessary complexity.**

`api-payload-guard` aims to remain small, predictable, easy to understand, and easy to integrate.

---

# 📜 License

MIT License

---

## ⭐ Support

If `api-payload-guard` helps your project:

* ⭐ Star the project on GitHub
* 📦 Use it in your Node.js APIs
* 🐛 Report issues
* 💡 Suggest improvements
* 🤝 Contribute to the project

---

**🛡️ Validate early. Reject unexpected data. Protect your API boundary.**

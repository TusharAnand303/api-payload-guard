import {
  assertPayload,
  createPayloadGuard,
  defineSchema,
  guardPayload,
  type InferPayload,
} from "../dist/index.js";

const userSchema = defineSchema({
  email: { type: "string", required: true, format: "email" },
  role: { type: "string", enum: ["user", "admin"] as const },
  active: { type: "boolean", default: true },
  profile: {
    type: "object",
    schema: {
      age: { type: "integer", required: true },
    },
  },
  tags: { type: "array", items: { type: "string" } },
});

type User = InferPayload<typeof userSchema>;

const user: User = {
  email: "dev@example.com",
  active: true,
  profile: { age: 24 },
  tags: ["typescript"],
};

const result = guardPayload(user, userSchema);
if (result.valid) {
  const email: string = result.data.email;
  const role: "user" | "admin" | undefined = result.data.role;
  const age: number | undefined = result.data.profile?.age;
  void [email, role, age];
}

const validateUser = createPayloadGuard(userSchema);
const compiledResult = validateUser(user);
if (compiledResult.valid) {
  const active: boolean = compiledResult.data.active;
  void active;
}

const asserted = assertPayload(user, userSchema);
const assertedEmail: string = asserted.email;
void assertedEmail;

// @ts-expect-error `email` is required.
const invalidUser: User = { active: true };
void invalidUser;

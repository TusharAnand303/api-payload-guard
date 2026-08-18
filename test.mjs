import { guardPayload } from "./dist/index.js";

const schema = {
  name: {
    type: "string",
    required: true,
  },

  email: {
    type: "string",
    required: true,
  },

  age: {
    type: "number",
    required: true,
  },
};

const payload = {
  name: "Tushar",
};

const result = guardPayload(payload, schema);

console.log(result);
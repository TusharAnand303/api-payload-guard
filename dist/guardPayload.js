function getValueType(value) {
    if (Array.isArray(value)) {
        return "array";
    }
    if (value === null) {
        return "null";
    }
    return typeof value;
}
export function guardPayload(payload, schema) {
    const errors = [];
    // Payload itself must be an object
    if (typeof payload !== "object" ||
        payload === null ||
        Array.isArray(payload)) {
        return {
            valid: false,
            data: null,
            errors: [
                {
                    field: "$payload",
                    code: "INVALID_PAYLOAD",
                    message: "Payload must be an object",
                },
            ],
        };
    }
    const payloadObject = payload;
    // Check required fields and types
    for (const [field, rules] of Object.entries(schema)) {
        const value = payloadObject[field];
        if (rules.required && value === undefined) {
            errors.push({
                field,
                code: "REQUIRED_FIELD",
                message: `${field} is required`,
            });
            continue;
        }
        if (value === undefined) {
            continue;
        }
        const receivedType = getValueType(value);
        if (receivedType !== rules.type) {
            errors.push({
                field,
                code: "INVALID_TYPE",
                expected: rules.type,
                received: receivedType,
                message: `${field} must be a ${rules.type}`,
            });
        }
    }
    // Reject unknown fields
    for (const field of Object.keys(payloadObject)) {
        if (!(field in schema)) {
            errors.push({
                field,
                code: "UNKNOWN_FIELD",
                message: `${field} is not allowed`,
            });
        }
    }
    if (errors.length > 0) {
        return {
            valid: false,
            data: null,
            errors,
        };
    }
    return {
        valid: true,
        data: payloadObject,
        errors: [],
    };
}
//# sourceMappingURL=guardPayload.js.map
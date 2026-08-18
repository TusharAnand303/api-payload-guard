export type FieldType = "string" | "number" | "boolean" | "array" | "object";
export interface FieldRule {
    type: FieldType;
    required?: boolean;
}
export type PayloadSchema = Record<string, FieldRule>;
export interface ValidationError {
    field: string;
    code: string;
    message: string;
    expected?: string;
    received?: string;
}
export interface GuardSuccess {
    valid: true;
    data: Record<string, unknown>;
    errors: [];
}
export interface GuardFailure {
    valid: false;
    data: null;
    errors: ValidationError[];
}
export type GuardResult = GuardSuccess | GuardFailure;
//# sourceMappingURL=types.d.ts.map
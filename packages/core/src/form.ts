import { recordEvent } from "./trace.js";
import type { FieldDefinition, FormDefinition, PrivacyMode } from "./types.js";

interface FieldOptions {
  private?: boolean;
  privacy?: PrivacyMode;
  length?: number;
}

function fieldDefinition<T>(
  name: string,
  parse: (value: unknown) => T,
  options: FieldOptions = {},
): FieldDefinition<T> {
  return {
    name,
    privacy: options.private ? "secret" : options.privacy ?? "public",
    parse(value) {
      const parsed = parse(value);
      if (options.length && String(parsed).length !== options.length) {
        throw new Error(`${name} must be ${options.length} characters`);
      }
      return parsed;
    },
  };
}

export const field = {
  string(options: FieldOptions = {}) {
    return fieldDefinition("string", (value) => String(value), options);
  },
  email(options: FieldOptions = {}) {
    return fieldDefinition(
      "email",
      (value) => {
        const email = String(value);
        if (!email.includes("@")) {
          throw new Error("Email must include @");
        }
        return email;
      },
      options,
    );
  },
};

export function form<TFields extends Record<string, FieldDefinition<unknown>>>(
  name: string,
  fields: TFields,
): FormDefinition<TFields> {
  const value: FormDefinition<TFields>["value"] = {};

  return {
    name,
    fields,
    value,
    set(fieldName, nextValue) {
      const fieldDef = fields[fieldName];
      if (!fieldDef) {
        throw new Error(`Unknown field ${String(fieldName)}`);
      }
      const startedAt = performance.now();

      try {
        value[fieldName] = fieldDef.parse(nextValue) as never;
        recordEvent({
          type: "form.field.changed",
          name: `${name}.${String(fieldName)}`,
          durationMs: performance.now() - startedAt,
          result: "success",
          attributes: {
            privacy: fieldDef.privacy,
          },
        });
      } catch (error) {
        recordEvent({
          type: "form.field.validation_failed",
          name: `${name}.${String(fieldName)}`,
          durationMs: performance.now() - startedAt,
          result: "error",
          attributes: {
            error: error instanceof Error ? error.message : String(error),
            privacy: fieldDef.privacy,
          },
        });
        throw error;
      }
    },
  };
}

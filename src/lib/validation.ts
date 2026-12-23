import { PRIORITIES, SKILLS, type NewRequestInput, type Priority, type Skill } from "./types";

export type FieldErrors = Partial<Record<keyof NewRequestInput | "body", string>>;

export type ValidationResult =
  | { ok: true; value: NewRequestInput }
  | { ok: false; errors: FieldErrors };

function isInt(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v);
}

// Strict on types: "2" is not accepted for a number field. The form sends real
// numbers, so a string here means the client is doing something wrong.
export function validateNewRequest(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: { body: "Request body must be a JSON object" } };
  }

  const { title, priority, skill, effortPoints } = body as Record<string, unknown>;
  const errors: FieldErrors = {};

  const trimmed = typeof title === "string" ? title.trim() : "";
  if (typeof title !== "string") {
    errors.title = "Title is required";
  } else if (trimmed.length < 3 || trimmed.length > 120) {
    errors.title = "Title must be between 3 and 120 characters";
  }

  if (!isInt(priority) || !PRIORITIES.includes(priority as Priority)) {
    errors.priority = "Priority must be 1, 2 or 3";
  }

  if (typeof skill !== "string" || !SKILLS.includes(skill as Skill)) {
    errors.skill = `Skill must be one of: ${SKILLS.join(", ")}`;
  }

  if (!isInt(effortPoints) || effortPoints < 1 || effortPoints > 5) {
    errors.effortPoints = "Effort must be a whole number from 1 to 5";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      title: trimmed,
      priority: priority as Priority,
      skill: skill as Skill,
      effortPoints: effortPoints as number,
    },
  };
}

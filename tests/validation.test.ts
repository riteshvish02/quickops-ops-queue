import { describe, expect, it } from "vitest";
import { validateNewRequest } from "@/lib/validation";

const valid = { title: "Fix login page", priority: 1, skill: "ui", effortPoints: 2 };

describe("validateNewRequest", () => {
  it("accepts a valid request and trims the title", () => {
    const result = validateNewRequest({ ...valid, title: "  Fix login page  " });
    expect(result).toEqual({ ok: true, value: valid });
  });

  it("rejects titles outside 3-120 characters", () => {
    expect(validateNewRequest({ ...valid, title: "ab" }).ok).toBe(false);
    expect(validateNewRequest({ ...valid, title: "      " }).ok).toBe(false);
    expect(validateNewRequest({ ...valid, title: "a".repeat(121) }).ok).toBe(false);
  });

  it("rejects invalid priority values", () => {
    expect(validateNewRequest({ ...valid, priority: 0 }).ok).toBe(false);
    expect(validateNewRequest({ ...valid, priority: 4 }).ok).toBe(false);
    expect(validateNewRequest({ ...valid, priority: "1" }).ok).toBe(false);
  });

  it("rejects unknown skills", () => {
    expect(validateNewRequest({ ...valid, skill: "design" }).ok).toBe(false);
    expect(validateNewRequest({ ...valid, skill: "API" }).ok).toBe(false);
  });

  it("rejects effortPoints outside 1-5 or non-integers", () => {
    expect(validateNewRequest({ ...valid, effortPoints: 0 }).ok).toBe(false);
    expect(validateNewRequest({ ...valid, effortPoints: 6 }).ok).toBe(false);
    expect(validateNewRequest({ ...valid, effortPoints: 2.5 }).ok).toBe(false);
  });

  it("reports every bad field at once", () => {
    const result = validateNewRequest({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(
        ["effortPoints", "priority", "skill", "title"],
      );
    }
  });

  it("rejects a body that is not an object", () => {
    const result = validateNewRequest(null);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.body).toBeDefined();
  });
});

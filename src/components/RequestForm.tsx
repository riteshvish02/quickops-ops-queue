"use client";

import { useState, type FormEvent } from "react";
import { ApiError, addRequest } from "@/lib/client";
import { PRIORITY_LABEL } from "@/lib/labels";
import { PRIORITIES, SKILLS, type OpsRequest, type Priority, type Skill } from "@/lib/types";

interface RequestFormProps {
  onCreated: (request: OpsRequest) => void;
}

export function RequestForm({ onCreated }: RequestFormProps) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>(2);
  const [skill, setSkill] = useState<Skill>("api");
  const [effortPoints, setEffortPoints] = useState<string>("2");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    setFormError(null);

    const trimmed = title.trim();
    const effort = Number(effortPoints);
    const nextErrors: Record<string, string> = {};

    if (trimmed.length < 3 || trimmed.length > 120) {
      nextErrors.title = "Title must be between 3 and 120 characters";
    }
    if (!Number.isInteger(effort) || effort < 1 || effort > 5) {
      nextErrors.effortPoints = "Effort must be a whole number from 1 to 5";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const created = await addRequest({
        title: trimmed,
        priority,
        skill,
        effortPoints: effort,
      });
      setTitle("");
      setPriority(2);
      setSkill("api");
      setEffortPoints("2");
      onCreated(created);
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fields).length > 0) {
          setErrors(err.fields);
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError("Could not create request.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="add-request-heading">
      <h2 id="add-request-heading" className="panel-title">
        New request
      </h2>
      <form className="req-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="req-title">Title</label>
          <input
            id="req-title"
            name="title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: "" }));
            }}
            placeholder="e.g. Fix webhook retries"
            maxLength={120}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "req-title-error" : undefined}
            disabled={submitting}
          />
          {errors.title && (
            <p id="req-title-error" className="field-error">
              {errors.title}
            </p>
          )}
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="req-priority">Priority</label>
            <select
              id="req-priority"
              name="priority"
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value) as Priority)}
              disabled={submitting}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  P{p} - {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
            {errors.priority && <p className="field-error">{errors.priority}</p>}
          </div>

          <div className="field">
            <label htmlFor="req-effort">Effort (1-5)</label>
            <input
              id="req-effort"
              name="effortPoints"
              type="number"
              min={1}
              max={5}
              step={1}
              value={effortPoints}
              onChange={(e) => {
                setEffortPoints(e.target.value);
                if (errors.effortPoints) {
                  setErrors((prev) => ({ ...prev, effortPoints: "" }));
                }
              }}
              aria-invalid={Boolean(errors.effortPoints)}
              aria-describedby={errors.effortPoints ? "req-effort-error" : undefined}
              disabled={submitting}
            />
            {errors.effortPoints && (
              <p id="req-effort-error" className="field-error">
                {errors.effortPoints}
              </p>
            )}
          </div>
        </div>

        <div className="field">
          <label htmlFor="req-skill">Skill</label>
          <select
            id="req-skill"
            name="skill"
            value={skill}
            onChange={(e) => setSkill(e.target.value as Skill)}
            disabled={submitting}
          >
            {SKILLS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {errors.skill && <p className="field-error">{errors.skill}</p>}
        </div>

        {formError && (
          <p className="field-error" role="alert">
            {formError}
          </p>
        )}

        <button type="submit" className="btn btn-secondary" disabled={submitting}>
          {submitting ? "Adding..." : "Add request"}
        </button>
      </form>
    </section>
  );
}

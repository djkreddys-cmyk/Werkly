"use client";

import { useState } from "react";

export type CandidateFieldFilterValue = { field: string; value: string; fields?: Record<string, string> };
export const emptyCandidateFieldFilter: CandidateFieldFilterValue = { field: "", value: "" };
export type CandidateFieldOption = readonly [key: string, label: string];

const languageAndGenderFields = [
  ["gender", "Gender"], ["motherTongue", "Mother tongue"], ["otherLanguages", "Other languages"],
] as const;

const profileFields = [
  ["experience", "Experience"], ["currentCompany", "Current company"],
  ["currentLocation", "Current location"], ["currentDesignation", "Current designation"],
  ["preferredRole", "Preferred role"], ["preferredLocation", "Preferred location"],
  ["preferredSector", "Preferred sector"],
] as const;

export const compensationFields = [["currentCtc", "Current CTC"], ["expectedCtc", "Expected CTC"]] as const;
type CompensationField = (typeof compensationFields)[number][0];

export function CandidateSalaryFilter({ filter, onChange }: {
  filter: CandidateFieldFilterValue;
  onChange: (filter: CandidateFieldFilterValue) => void;
}) {
  const [selected, setSelected] = useState<CompensationField | "">("");
  const valueFor = (field: CompensationField) => filter.fields?.[field] ?? (filter.field === field ? filter.value : "");
  const active = compensationFields.filter(([field]) => valueFor(field).trim());
  const field = selected || active[0]?.[0] || "currentCtc";
  const label = field === "currentCtc" ? "Current CTC" : "Expected CTC";
  return (
    <details className="border-t border-[var(--color-line)] py-3">
      <summary className="cursor-pointer text-sm font-semibold">Salary{active.length ? ` (${active.length} active)` : ""}</summary>
      <div className="mt-3 grid gap-2">
        <label className="grid gap-1 text-xs font-semibold">
          CTC field
          <select value={field} onChange={(event) => setSelected(event.target.value as CompensationField)}
            className="w-full rounded border border-[var(--color-line)] bg-white px-3 py-2 text-sm">
            {compensationFields.map(([key, name]) => <option key={key} value={key}>{name}{valueFor(key).trim() ? " (active)" : ""}</option>)}
          </select>
        </label>
        <input aria-label={label} value={valueFor(field)} placeholder={`Enter ${label}`}
          onChange={(event) => onChange({ ...filter, fields: { ...filter.fields, [field]: event.target.value } })}
          className="w-full rounded border border-[var(--color-line)] px-3 py-2 text-sm" />
      </div>
    </details>
  );
}
export const enquiryFieldOptions = [...languageAndGenderFields, ...profileFields, ...compensationFields, ["createdAt", "Submission date"]] as const;
export const applicantFieldOptions = [
  ...languageAndGenderFields, ...profileFields, ["jobLocation", "Job location"],
  ["sector", "Job sector"], ["noticePeriod", "Notice period"],
] as const;
export const resumeFieldOptions = [
  ...languageAndGenderFields, ["targetRole", "Target role"], ["location", "Location"],
  ["yearsExperience", "Years of experience"], ["skills", "Skills"], ["createdAt", "Submission date"],
] as const;

export function readCandidateFieldFilter(value: unknown): CandidateFieldFilterValue {
  if (!value || typeof value !== "object") return emptyCandidateFieldFilter;
  const filter = value as Partial<CandidateFieldFilterValue>;
  const fields = filter.fields && typeof filter.fields === "object"
    ? Object.fromEntries(Object.entries(filter.fields).filter(([, entry]) => typeof entry === "string"))
    : undefined;
  return {
    field: typeof filter.field === "string" ? filter.field : "",
    value: typeof filter.value === "string" ? filter.value : "",
    fields,
  };
}

function matchesExperienceYears(value: unknown, filter: string) {
  const query = filter.match(/^(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?|y)?$/);
  if (!query || (typeof value !== "string" && typeof value !== "number")) return false;

  const experience = String(value).trim().toLowerCase().match(
    /^(?:(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?|y)(?![a-z])\s*(?:(?:,|and)\s*)?(?:(\d+(?:\.\d+)?)\s*(?:months?|mos?|m)(?![a-z]))?\s*\+?|(\d+(?:\.\d+)?)\s*\+?|(\d+(?:\.\d+)?)\s*(?:months?|mos?|m))$/,
  );
  if (!experience) return false;
  const years = Number(experience[1] ?? experience[3] ?? 0)
    + Number(experience[2] ?? experience[4] ?? 0) / 12;
  const requestedYears = Number(query[1]);
  return Number.isInteger(requestedYears) ? Math.floor(years) === requestedYears : years === requestedYears;
}

export function matchesCandidateField(
  record: object,
  filter: CandidateFieldFilterValue,
  options: readonly CandidateFieldOption[],
) {
  return options.every(([key]) => {
    const needle = (filter.fields?.[key] ?? (filter.field === key ? filter.value : "")).trim().toLowerCase();
    if (!needle) return true;
    const value = (record as Record<string, unknown>)[key];
    if (key === "experience" || key === "yearsExperience") return matchesExperienceYears(value, needle);
    return typeof value === "string" && value.toLowerCase().includes(needle);
  });
}

export function CandidateFieldFilter({ options, filter, onChange }: {
  options: readonly CandidateFieldOption[];
  filter: CandidateFieldFilterValue;
  onChange: (filter: CandidateFieldFilterValue) => void;
}) {
  return options.map(([key, label]) => {
    const value = filter.fields?.[key] ?? (filter.field === key ? filter.value : "");
    return (
      <details key={key} className="border-t border-[var(--color-line)] py-3">
        <summary className="cursor-pointer text-sm font-semibold">
          <span>{label}{value.trim() && <span className="ml-2 text-[var(--color-dark)]" aria-label="Active filter">•</span>}</span>
        </summary>
        <input aria-label={label} placeholder={key === "experience" || key === "yearsExperience" ? "e.g. 7" : `Enter ${label.toLowerCase()}`} value={value}
          onChange={(event) => onChange({ ...filter, fields: { ...filter.fields, [key]: event.target.value } })}
          className="mt-3 w-full min-w-0 rounded border border-[var(--color-line)] px-3 py-2 text-sm font-normal" />
      </details>
    );
  });
}

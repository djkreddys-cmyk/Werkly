"use client";

import { emptyCandidateFieldFilter, matchesCandidateField, resumeFieldOptions, type CandidateFieldFilterValue } from "@/components/candidate-field-filter";

import { useEffect, useMemo, useState } from "react";
import type { ResumeBuilderSubmission } from "@/lib/jobs";
import { formatPersonName } from "@/lib/format";
import { printHtmlInCurrentPage, printUrlInCurrentPage } from "@/lib/browser-print";
import {
  buildPdfMarkup,
  type ResumeData,
  type TemplateStyle,
} from "@/components/resume-builder-v2";

type StoredResumePayload = ResumeData & {
  template?: TemplateStyle;
  photoDataUrl?: string;
};

function getRegeneratedResumeMarkup(item?: ResumeBuilderSubmission | null) {
  const payload = item?.resumePayload;
  if (!payload || typeof payload !== "object") {
    return "";
  }

  const candidate = payload as Partial<StoredResumePayload>;
  if (
    typeof candidate.fullName !== "string" ||
    typeof candidate.targetRole !== "string" ||
    typeof candidate.contactLine !== "string" ||
    !Array.isArray(candidate.personalInfo) ||
    !Array.isArray(candidate.coreSkills) ||
    !Array.isArray(candidate.strengths) ||
    !Array.isArray(candidate.experience) ||
    !Array.isArray(candidate.education) ||
    !Array.isArray(candidate.certifications)
  ) {
    return "";
  }

  return buildPdfMarkup(
    candidate as StoredResumePayload,
    candidate.template || "executive",
    candidate.photoDataUrl
  );
}

function getStoredResumeMimeType(item: ResumeBuilderSubmission) {
  const dataUrlMimeType = item.resumeFileData?.match(/^data:([^;,]+)/i)?.[1];
  if (dataUrlMimeType) {
    return dataUrlMimeType.toLowerCase();
  }

  if (item.resumeFileType) {
    return item.resumeFileType.toLowerCase();
  }

  const fileName = item.resumeFileName?.toLowerCase() ?? "";
  if (fileName.endsWith(".pdf")) {
    return "application/pdf";
  }
  if (fileName.endsWith(".html") || fileName.endsWith(".htm")) {
    return "text/html";
  }

  return "application/octet-stream";
}

function createStoredResumeObjectUrl(dataUrl: string, mimeType: string) {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex === -1) {
    return "";
  }

  const header = dataUrl.slice(0, commaIndex);
  const payload = dataUrl.slice(commaIndex + 1);

  try {
    const binary = /;base64/i.test(header)
      ? window.atob(payload)
      : decodeURIComponent(payload);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  } catch {
    return "";
  }
}

function addStoredResumePrintStyles(markup: string) {
  const printStyles = `<style>
    img.photo {
      display: block !important;
      width: 96px !important;
      height: 112px !important;
      min-width: 96px !important;
      max-width: 96px !important;
      min-height: 112px !important;
      max-height: 112px !important;
      object-fit: cover !important;
      object-position: center top !important;
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    .photo-wrap, .hero, .top, .top-left {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
  </style>`;

  return markup.includes("</head>")
    ? markup.replace("</head>", `${printStyles}</head>`)
    : `${printStyles}${markup}`;
}

function formatDateTime(value?: string) {
  if (!value) {
    return "Not captured";
  }

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function AdminResumeBuildersPanel({ fieldFilter = emptyCandidateFieldFilter }: { fieldFilter?: CandidateFieldFilterValue }) {
  const [token] = useState(
    typeof window !== "undefined"
      ? window.localStorage.getItem("werklyAdminToken") ?? ""
      : ""
  );
  const [submissions, setSubmissions] = useState<ResumeBuilderSubmission[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(Boolean(token));
  const [error, setError] = useState("");
  const [previewSubmission, setPreviewSubmission] = useState<ResumeBuilderSubmission | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState("");

  useEffect(() => {
    if (!token) {
      return;
    }

    fetch("/api/admin/resume-builders?slim=1", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const result = (await response.json()) as {
          submissions?: ResumeBuilderSubmission[];
          message?: string;
        };

        if (!response.ok) {
          throw new Error(result.message || "Unable to load resume builder candidates.");
        }

        setSubmissions(result.submissions ?? []);
      })
      .catch((loadError) => {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load resume builder candidates."
        );
      })
      .finally(() => setIsLoading(false));
  }, [token]);

  useEffect(() => {
    if (
      !previewSubmission?.resumeFileData ||
      getStoredResumeMimeType(previewSubmission) !== "application/pdf" ||
      getRegeneratedResumeMarkup(previewSubmission)
    ) {
      setPreviewObjectUrl("");
      return;
    }

    const objectUrl = createStoredResumeObjectUrl(
      previewSubmission.resumeFileData,
      "application/pdf"
    );
    setPreviewObjectUrl(objectUrl);

    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [previewSubmission]);

  const filteredSubmissions = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const fieldMatches = submissions.filter((item) => matchesCandidateField(item, fieldFilter, resumeFieldOptions));
    if (!needle) {
      return fieldMatches;
    }

    return fieldMatches.filter((item) =>
      [
        item.candidateName,
        item.candidateEmail,
        item.candidatePhone,
        item.gender,
        item.motherTongue,
        item.otherLanguages,
        item.targetRole,
        item.location,
        item.skills,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [query, submissions, fieldFilter]);

  function decodeStoredResume(item?: ResumeBuilderSubmission | null) {
    const regeneratedMarkup = getRegeneratedResumeMarkup(item);
    if (regeneratedMarkup) {
      return regeneratedMarkup;
    }

    if (!item?.resumeFileData || getStoredResumeMimeType(item) === "application/pdf") {
      return "";
    }

    const [header = "", payload = ""] = item.resumeFileData.split(",", 2);
    if (!payload) {
      return "";
    }

    try {
      const binary = /;base64/i.test(header)
        ? window.atob(payload)
        : decodeURIComponent(payload);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const markup = new TextDecoder().decode(bytes);
      return markup.trimStart().startsWith("<") ? markup : "";
    } catch {
      return "";
    }
  }

  async function downloadStoredResume(item: ResumeBuilderSubmission) {
    if (!item.resumeFileData || !item.resumeFileName) {
      return;
    }

    const regeneratedMarkup = getRegeneratedResumeMarkup(item);
    if (getStoredResumeMimeType(item) === "application/pdf" && regeneratedMarkup) {
      await printStoredResume(item);
      return;
    }

    if (regeneratedMarkup) {
      const objectUrl = URL.createObjectURL(
        new Blob([regeneratedMarkup], { type: "application/msword" })
      );
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = item.resumeFileName.replace(/\.[^.]+$/, "") + ".doc";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
      return;
    }

    const link = document.createElement("a");
    link.href = item.resumeFileData;
    link.download = item.resumeFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function printStoredResume(item: ResumeBuilderSubmission) {
    const markup = decodeStoredResume(item);
    if (!markup && getStoredResumeMimeType(item) === "application/pdf" && item.resumeFileData) {
      const objectUrl = createStoredResumeObjectUrl(item.resumeFileData, "application/pdf");
      if (!objectUrl) {
        return;
      }

      printUrlInCurrentPage(objectUrl, () => {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      });
      return;
    }

    if (!markup) {
      return;
    }

    await printHtmlInCurrentPage(addStoredResumePrintStyles(markup));
  }

  async function loadStoredResume(item: ResumeBuilderSubmission) {
    if (item.resumeFileData && item.resumeFileName) {
      return item;
    }

    const response = await fetch(`/api/admin/resume-builders/${item.id}/resume`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const result = (await response.json()) as {
      resumeFileData?: string;
      resumeFileName?: string;
      resumeFileType?: string;
      resumePayload?: unknown;
      message?: string;
    };

    if (!response.ok || !result.resumeFileData || !result.resumeFileName) {
      throw new Error(result.message || "Unable to load stored resume.");
    }

    const hydrated = {
      ...item,
      resumeFileData: result.resumeFileData,
      resumeFileName: result.resumeFileName,
      resumeFileType: result.resumeFileType,
      resumePayload: result.resumePayload,
      resumeAvailable: true,
    };
    setSubmissions((current) =>
      current.map((submission) => (submission.id === item.id ? hydrated : submission))
    );
    return hydrated;
  }

  async function openStoredResume(item: ResumeBuilderSubmission) {
    try {
      setPreviewSubmission(await loadStoredResume(item));
    } catch (resumeError) {
      setError(resumeError instanceof Error ? resumeError.message : "Unable to load stored resume.");
    }
  }

  async function downloadStoredResumeOnDemand(item: ResumeBuilderSubmission) {
    try {
      await downloadStoredResume(await loadStoredResume(item));
    } catch (resumeError) {
      setError(
        resumeError instanceof Error ? resumeError.message : "Unable to download stored resume."
      );
    }
  }

  const previewMimeType = previewSubmission
    ? getStoredResumeMimeType(previewSubmission)
    : "";
  const previewMarkup = decodeStoredResume(previewSubmission);

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      ) : null}

      <section className="grid border-y border-[var(--color-line)] bg-[#f8fafb] md:grid-cols-3">
        <div className="border-b border-[var(--color-line)] px-4 py-3 md:border-b-0 md:border-r">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-muted)]">Total Built</p>
          <p className="mt-1 text-2xl font-semibold text-[var(--color-ink)]">
            {submissions.length}
          </p>
        </div>
        <div className="border-b border-[var(--color-line)] px-4 py-3 md:border-b-0 md:border-r">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-muted)]">With Resume Copy</p>
          <p className="mt-1 text-2xl font-semibold text-[var(--color-ink)]">
            {submissions.filter((item) => item.resumeAvailable || item.resumeFileData).length}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-muted)]">Filtered</p>
          <p className="mt-1 text-2xl font-semibold text-[var(--color-ink)]">
            {filteredSubmissions.length}
          </p>
        </div>
      </section>

      <section className="border border-[var(--color-line)] bg-white">
        <div className="flex flex-col gap-4 border-b border-[var(--color-line)] bg-[#f8fafb] px-4 py-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-accent-strong)]">Resume Builders</p>
            <h2 className="mt-1 text-xl font-semibold leading-tight text-[var(--color-ink)]">
              Candidates who generated a resume on the website.
            </h2>
            <p className="muted-copy mt-1 max-w-3xl text-sm leading-6">
              Each generated resume is saved here with the final downloadable copy.
            </p>
          </div>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email, role, phone"
            className="w-full rounded border border-[var(--color-line)] bg-white px-3 py-2.5 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-dark)] xl:max-w-md"
          />
        </div>

        {isLoading ? (
          <p className="muted-copy px-4 py-8 text-sm">Loading resume builder candidates...</p>
        ) : filteredSubmissions.length === 0 ? (
          <p className="muted-copy px-4 py-8 text-sm">No resume builder candidates are available yet.</p>
        ) : (
          <div className="overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full border-collapse">
                <thead>
                  <tr className="bg-[rgba(8,96,108,0.05)] text-left">
                    {["Candidate", "Contact", "Role", "Location", "Skills", "Created", "Resume"].map(
                      (heading) => (
                        <th
                          key={heading}
                          className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-muted)]"
                        >
                          {heading}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filteredSubmissions.map((item, index) => (
                    <tr
                      key={item.id}
                      className={
                        index === filteredSubmissions.length - 1
                          ? "align-top"
                          : "align-top border-b border-[var(--color-line)]"
                      }
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-[var(--color-ink)]">
                          {formatPersonName(item.candidateName)}
                        </p>
                        <p className="mt-1 text-sm text-[var(--color-muted)]">
                          {item.yearsExperience || "Experience not added"}
                        </p>
                        {[item.gender, item.motherTongue, item.otherLanguages].filter(Boolean).length > 0 ? (
                          <p className="mt-1 text-xs text-[var(--color-muted)]">
                            {[item.gender, item.motherTongue, item.otherLanguages].filter(Boolean).join(" | ")}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-4 text-sm text-[var(--color-muted)]">
                        <p>{item.candidateEmail}</p>
                        {item.candidatePhone ? <p className="mt-1">{item.candidatePhone}</p> : null}
                      </td>
                      <td className="px-4 py-4 text-sm text-[var(--color-muted)]">
                        {item.targetRole || "Role not added"}
                      </td>
                      <td className="px-4 py-4 text-sm text-[var(--color-muted)]">
                        {item.location || "Location not added"}
                      </td>
                      <td className="max-w-xs px-4 py-4 text-sm text-[var(--color-muted)]">
                        {item.skills || "Skills not added"}
                      </td>
                      <td className="px-4 py-4 text-sm text-[var(--color-muted)]">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="px-4 py-4 text-sm">
                        {(item.resumeAvailable || item.resumeFileData) && item.resumeFileName ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => void openStoredResume(item)}
                              className="rounded-xl border border-[var(--color-line)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-dark)]"
                            >
                              View Format
                            </button>
                            <button
                              type="button"
                              onClick={() => void downloadStoredResumeOnDemand(item)}
                              className="rounded-xl bg-[var(--color-dark)] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[var(--color-accent-strong)]"
                            >
                              Download
                            </button>
                          </div>
                        ) : (
                          <span className="text-[var(--color-muted)]">No file</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {previewSubmission ? (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-[1.8rem] border border-[var(--color-line)] bg-white shadow-[0_24px_80px_rgba(15,23,42,0.25)]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-line)] px-5 py-4">
              <div>
                <p className="eyebrow">Stored Resume Format</p>
                <h3 className="mt-2 text-xl font-semibold text-[var(--color-ink)]">
                  {formatPersonName(previewSubmission.candidateName)}
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void printStoredResume(previewSubmission)}
                  disabled={!previewMarkup && previewMimeType !== "application/pdf"}
                  className="rounded-2xl bg-[var(--color-dark)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--color-accent-strong)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => void downloadStoredResumeOnDemand(previewSubmission)}
                  className="rounded-2xl border border-[var(--color-line)] px-4 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-dark)]"
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSubmission(null)}
                  className="rounded-2xl border border-[var(--color-line)] px-4 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-dark)]"
                >
                  Close
                </button>
              </div>
            </div>
            {previewMarkup ? (
              <iframe
                title={`${previewSubmission.candidateName} resume preview`}
                srcDoc={previewMarkup}
                className="h-[76vh] w-full bg-white"
              />
            ) : previewMimeType === "application/pdf" && previewObjectUrl ? (
              <iframe
                title={`${previewSubmission.candidateName} PDF resume preview`}
                src={previewObjectUrl}
                className="h-[76vh] w-full bg-white"
              />
            ) : previewMimeType === "application/pdf" ? (
              <div className="flex h-[76vh] items-center justify-center p-6">
                <p className="text-sm font-medium text-[var(--color-muted)]">
                  Loading PDF preview...
                </p>
              </div>
            ) : (
              <div className="p-6">
                <p className="text-sm font-medium text-red-700">
                  This file format cannot be previewed safely. Use Download to open the original
                  resume.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { CandidateFieldFilter, CandidateSalaryFilter, emptyCandidateFieldFilter, enquiryFieldOptions, readCandidateFieldFilter, resumeFieldOptions } from "@/components/candidate-field-filter";
import { candidateFilterStorageScope } from "@/lib/candidate-filter-storage";
import type { SavedViewRecord } from "@/lib/workflow";

type CandidateWorkspaceView = "applicants" | "website-applications" | "resume-builders" | "website-enquiries" | "enquiries";

type CandidateWorkspaceOption = {
  value: CandidateWorkspaceView;
  label: string;
  description: string;
};

const candidateWorkspaceOptions: CandidateWorkspaceOption[] = [
  {
    value: "website-applications",
    label: "Job Apply Screen",
    description: "Candidates who applied for a specific job on the website",
  },
  {
    value: "website-enquiries",
    label: "Website Enquiry",
    description: "Candidates who submitted the general website enquiry form",
  },
  {
    value: "resume-builders",
    label: "Resume Builder",
    description: "Candidates who generated resumes",
  },
  {
    value: "applicants",
    label: "All Job Applicants",
    description: "Candidates applied or added against jobs",
  },
  {
    value: "enquiries",
    label: "All Candidate Enquiries",
    description: "Website and manually added enquiries",
  },
];

function LoadingPanel({ label }: { label: string }) {
  return (
    <section className="accent-card p-6">
      <p className="muted-copy text-sm">{label}</p>
    </section>
  );
}

const JobApplicantsPanel = dynamic(
  () =>
    import("@/components/admin-candidates-panel").then(
      (module) => module.AdminCandidatesPanel
    ),
  {
    ssr: false,
    loading: () => <LoadingPanel label="Loading job applicants..." />,
  }
);

const ResumeBuildersPanel = dynamic(
  () =>
    import("@/components/admin-resume-builders-panel").then(
      (module) => module.AdminResumeBuildersPanel
    ),
  {
    ssr: false,
    loading: () => <LoadingPanel label="Loading resume builders..." />,
  }
);

const CandidateEnquiriesPanel = dynamic(
  () =>
    import("@/components/admin-candidate-enquiries-panel").then(
      (module) => module.AdminCandidateEnquiriesPanel
    ),
  {
    ssr: false,
    loading: () => <LoadingPanel label="Loading candidate enquiries..." />,
  }
);

function getViewFromQuery() {
  if (typeof window === "undefined") {
    return null;
  }

  const type = new URLSearchParams(window.location.search).get("type");
  return candidateWorkspaceOptions.some((option) => option.value === type)
    ? (type as CandidateWorkspaceView)
    : null;
}

export function AdminMatchingCandidatesWorkspace() {
  return <JobApplicantsPanel view="matching" />;
}

export function AdminCandidatesWorkspace({
  initialView = "applicants",
}: {
  initialView?: CandidateWorkspaceView;
}) {
  const [view, setView] = useState<CandidateWorkspaceView>(() => {
    const queryView = getViewFromQuery();
    if (queryView) {
      return queryView;
    }

    if (typeof window === "undefined") {
      return initialView;
    }

    if (initialView !== "applicants") {
      return initialView;
    }

    const scope = candidateFilterStorageScope();
    const savedView = scope ? window.localStorage.getItem(`${scope}:source`) : null;
    return candidateWorkspaceOptions.some((option) => option.value === savedView)
      ? (savedView as CandidateWorkspaceView)
      : initialView;
  });

  const [fieldFilter, setFieldFilter] = useState(emptyCandidateFieldFilter);
  const [savedMessage, setSavedMessage] = useState("");
  const [savedFilters, setSavedFilters] = useState<SavedViewRecord[]>([]);
  const [isSavingFilter, setIsSavingFilter] = useState(false);
  const isResume = view === "resume-builders";
  const isEnquiry = view === "enquiries" || view === "website-enquiries";
  const savedViewKey = `source:${view}`;

  useEffect(() => {
    const scope = candidateFilterStorageScope();
    if (scope) window.localStorage.setItem(`${scope}:source`, view);
  }, [view]);

  useEffect(() => {
    if (!isEnquiry && !isResume) return;
    const token = window.localStorage.getItem("werklyAdminToken");
    if (!token) return;
    const controller = new AbortController();
    void fetch("/api/admin/saved-views?moduleKey=candidates&scope=mine", {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
      cache: "no-store",
    }).then(async (response) => {
      if (!response.ok) throw new Error("Could not load your saved filters.");
      const data = await response.json() as { views?: SavedViewRecord[] };
      if (!controller.signal.aborted) setSavedFilters(data.views ?? []);
    }).catch(() => {
      if (!controller.signal.aborted) setSavedMessage("Could not load your saved filters.");
    });
    return () => controller.abort();
  }, [isEnquiry, isResume]);

  async function saveSourceFilter() {
    const token = window.localStorage.getItem("werklyAdminToken");
    if (!token) {
      setSavedMessage("Sign in to save filters.");
      return;
    }
    setIsSavingFilter(true);
    try {
      const response = await fetch("/api/admin/saved-views", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleKey: "candidates",
          viewKey: savedViewKey,
          viewName: `My filters · ${new Date().toLocaleString("en-IN")}`,
          isShared: false,
          filters: { fieldFilter },
        }),
      });
      if (!response.ok) throw new Error("Could not save your filters.");
      const saved = await response.json() as SavedViewRecord;
      setSavedFilters((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setSavedMessage("Filters saved to your login.");
    } catch {
      setSavedMessage("Could not save your filters.");
    } finally {
      setIsSavingFilter(false);
    }
  }

  const sourceFilter = (
        <label className="grid gap-1 text-sm font-semibold">
          Source
          <select
            className="rounded-2xl border border-[var(--color-line)] bg-white px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-950 outline-none transition focus:border-[var(--color-dark)]"
            value={view}
            onChange={(event) => {
              setView(event.target.value as CandidateWorkspaceView);
              setFieldFilter(emptyCandidateFieldFilter);
              setSavedMessage("");
            }}
          >
            {candidateWorkspaceOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
  );

  if (!isResume && !isEnquiry) {
    return <JobApplicantsPanel websiteOnly={view === "website-applications"} sourceFilter={sourceFilter}
      onApplicantSourceChange={(websiteOnly) => setView(websiteOnly ? "website-applications" : "applicants")} />;
  }

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(220px,260px)_minmax(0,1fr)]">
      <aside aria-label="Candidate search filters" className="candidate-filter-sidebar grid min-w-0 self-start rounded-xl border border-[var(--color-line)] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Filters</h2>
          <button type="button" className="rounded-lg border border-[var(--color-line)] px-3 py-1.5 text-sm font-semibold hover:bg-slate-50" onClick={() => {
            setFieldFilter(emptyCandidateFieldFilter);
            setSavedMessage("");
          }}>Clear</button>
        </div>
        <details className="mt-3 border-t border-[var(--color-line)] py-3">
          <summary className="cursor-pointer text-sm font-semibold">Source</summary>
          <div className="mt-3">{sourceFilter}</div>
        </details>
        {isEnquiry && <CandidateSalaryFilter filter={fieldFilter} onChange={setFieldFilter} />}
        <CandidateFieldFilter options={isResume ? resumeFieldOptions : enquiryFieldOptions.filter(([key]) => key !== "currentCtc" && key !== "expectedCtc")} filter={fieldFilter} onChange={setFieldFilter} />
        <details className="mt-3 border-t border-[var(--color-line)] pt-4">
          <summary className="cursor-pointer rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-semibold">Save or load filters</summary>
          <div className="mt-2 grid gap-2 text-left text-sm">
            <p>Save your current filters for next time?</p>
            <button type="button" disabled={isSavingFilter} className="rounded-lg bg-[var(--color-dark)] px-3 py-2 font-semibold text-white disabled:opacity-50" onClick={() => void saveSourceFilter()}>Save selected filters</button>
            <label className="grid gap-1">
              Select a saved filter
              <select value="" className="w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2" onChange={(event) => {
                const saved = savedFilters.find((item) => item.id === event.target.value && item.viewKey === savedViewKey);
                if (!saved) return;
                setFieldFilter(readCandidateFieldFilter(saved.filters.fieldFilter));
                setSavedMessage("Saved filter applied.");
              }}>
                <option value="">Choose saved filters</option>
                {savedFilters.filter((item) => item.viewKey === savedViewKey).map((item) => (
                  <option key={item.id} value={item.id}>{item.viewName}</option>
                ))}
              </select>
            </label>
          </div>
        </details>
        {savedMessage && <p role="status" className="text-xs">{savedMessage}</p>}
      </aside>
      <div className="min-w-0">
        {isResume ? <ResumeBuildersPanel fieldFilter={fieldFilter} /> : (
          <CandidateEnquiriesPanel key={view} websiteOnly={view === "website-enquiries"} fieldFilter={fieldFilter} />
        )}
      </div>
    </div>
  );
}

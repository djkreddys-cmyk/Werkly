"use client";

import { useEffect, useRef, useState } from "react";
import { getListPage, ListPagination } from "@/components/list-pagination";
import type { ClientTransferRequestRecord } from "@/lib/crm";

const endpoint = "/api/admin/client-transfer-requests";
const buttonClass = "rounded-xl border border-[var(--color-line)] px-3 py-2 text-sm font-semibold disabled:opacity-50";

async function loadRequests(token: string, signal?: AbortSignal) {
  const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal });
  const result = await response.json() as { requests?: ClientTransferRequestRecord[]; message?: string };
  if (!response.ok) throw new Error(result.message || "Unable to load transfer requests.");
  return result.requests ?? [];
}

function dateLabel(value?: string) {
  return value ? new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "—";
}

export function ClientTransferApprovals() {
  const [requests, setRequests] = useState<ClientTransferRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [message, setMessage] = useState("");
  const [review, setReview] = useState<{ request: ClientTransferRequestRecord; status: "approved" | "rejected" } | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const submissionInProgress = useRef(false);
  const reviewNoteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (review) reviewNoteRef.current?.focus();
  }, [review]);

  useEffect(() => {
    const controller = new AbortController();
    const token = window.localStorage.getItem("werklyAdminToken") ?? "";
    const authorized = (window.localStorage.getItem("werklyAuthType") ?? "admin") === "admin" ||
      (window.localStorage.getItem("werklyAuthRole") ?? "super-admin") === "super-admin";
    const request = token && authorized
      ? loadRequests(token, controller.signal)
      : Promise.reject(new Error(token ? "Only a super admin can review client transfers." : "Sign in to review client transfers."));
    void request.then((data) => {
      if (!controller.signal.aborted) setRequests(data);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Unable to load transfer requests.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, []);

  async function submitReview() {
    if (!review || submissionInProgress.current) return;
    submissionInProgress.current = true;
    setSaving(true);
    setReviewError("");
    setMessage("");
    const token = window.localStorage.getItem("werklyAdminToken") ?? "";
    try {
      const response = await fetch(`${endpoint}/${encodeURIComponent(review.request.id)}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status: review.status, adminNote: note.trim() }),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || "Unable to review this transfer request.");
      setReview(null);
      setMessage(review.status === "approved" ? "Transfer approved." : "Transfer rejected.");
      setRequests((current) => current.filter(({ id }) => id !== review.request.id));
      try {
        setRequests(await loadRequests(token));
      } catch {
        setLoadError("The decision was saved, but the lists couldn’t be refreshed. Reload the page to see the latest history.");
      }
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : "Unable to review this transfer request.");
    } finally {
      submissionInProgress.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-semibold">Transfer Approvals</h2>
      {loading ? <p role="status">Loading transfer requests…</p> : null}
      {loadError ? <p role="alert" className="text-red-700">{loadError}</p> : null}
      {message ? <p role="status">{message}</p> : null}
      {!loading && !loadError && (
        <>
          <TransferTable title="Pending Requests" requests={requests.filter(({ status }) => status === "pending")} onReview={(request, status) => {
            if (submissionInProgress.current) return;
            setNote("");
            setReviewError("");
            setReview({ request, status });
          }} />
          <TransferTable title="Approval History" requests={requests.filter(({ status }) => status !== "pending").sort((a, b) => (b.reviewedAt || b.createdAt).localeCompare(a.reviewedAt || a.createdAt))} />
        </>
      )}
      {review && (
        <section className="accent-card p-5" aria-label="Confirm transfer decision">
          <form onSubmit={(event) => { event.preventDefault(); void submitReview(); }} className="space-y-3">
            <h3 className="font-semibold">{review.status === "approved" ? "Approve" : "Reject"} the transfer for {review.request.clientName}?</h3>
            <p className="text-sm">Requested assignee: {review.request.requestedToEmployeeName}</p>
            <label className="block text-sm">
              Decision note (optional)
              <textarea ref={reviewNoteRef} value={note} disabled={saving} onChange={(event) => setNote(event.target.value)} className="mt-1 block w-full rounded-lg border border-[var(--color-line)] p-3" />
            </label>
            {reviewError ? <p role="alert" className="text-red-700">{reviewError}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={saving} className={buttonClass}>{saving ? "Saving…" : review.status === "approved" ? "Confirm approval" : "Confirm rejection"}</button>
              <button type="button" disabled={saving} className={buttonClass} onClick={() => setReview(null)}>Cancel</button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

function TransferTable({ title, requests, onReview }: {
  title: string;
  requests: ClientTransferRequestRecord[];
  onReview?: (request: ClientTransferRequestRecord, status: "approved" | "rejected") => void;
}) {
  const [requestedPage, setPage] = useState(1);
  const { page, pageCount, rows } = getListPage(requests, requestedPage);
  const headings = ["Client", "Requested by", "Transfer to", "Type", "Effective dates", "Reason", ...(onReview ? ["Requested", "Actions"] : ["Decision", "Reviewed by", "Reviewed on", "Decision note"])];
  return (
    <section className="accent-card p-5">
      <h3 className="mb-3 text-lg font-semibold">{title} <span className="text-sm font-normal">({requests.length})</span></h3>
      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-[var(--color-line)]" role="region" aria-label={title} tabIndex={0}>
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr>{headings.map((heading) => <th className="px-3" scope="col" key={heading}>{heading}</th>)}</tr></thead>
            <tbody>
              {rows.map((request) => (
                <tr key={request.id} className="border-t border-[var(--color-line)]">
                  <td className="px-3 font-semibold">{request.clientName}</td>
                  <td className="px-3">{request.requestedByEmployeeName}</td>
                  <td className="px-3">{request.requestedToEmployeeName}</td>
                  <td className="px-3 capitalize">{(request.assignmentType ?? "ownership-transfer").replaceAll("-", " ")}</td>
                  <td className="px-3">{dateLabel(request.effectiveFromDate)}{request.effectiveToDate ? ` – ${dateLabel(request.effectiveToDate)}` : ""}</td>
                  <td className="px-3">{request.reason || "—"}</td>
                  {onReview ? (
                    <>
                      <td className="px-3">{dateLabel(request.createdAt)}</td>
                      <td className="px-3"><div className="flex gap-2">
                        <button type="button" className={buttonClass} onClick={() => onReview(request, "approved")}>Approve</button>
                        <button type="button" className={buttonClass} onClick={() => onReview(request, "rejected")}>Reject</button>
                      </div></td>
                    </>
                  ) : (
                    <>
                      <td className="px-3 capitalize">{request.status}</td>
                      <td className="px-3">{request.reviewedByEmployeeName || "—"}</td>
                      <td className="px-3">{dateLabel(request.reviewedAt)}</td>
                      <td className="px-3">{request.adminNote || "—"}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="muted-copy text-sm">{onReview ? "No pending transfer requests." : "No previous decisions."}</p>}
      <ListPagination page={page} pageCount={pageCount} total={requests.length} label={`${title} pagination`} onPageChange={setPage} />
    </section>
  );
}

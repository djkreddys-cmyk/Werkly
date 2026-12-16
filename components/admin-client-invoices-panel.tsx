"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ClientRecord } from "@/lib/crm";
import type { JobApplication, JobSummary } from "@/lib/jobs";
import {
  calculateGstBreakup,
  formatFinanceBankAccountLabel,
  invoiceNumberFromInvoices,
  readFinanceBankAccounts,
  readFinanceInvoices,
  readFinanceStoreFromBackend,
  writeFinanceStoreToBackend,
  type FinanceBankAccountRecord,
  type FinanceInvoiceRecord,
  type FinanceStore,
} from "@/lib/finance";
import { formatPersonName } from "@/lib/format";
import { buildPrintableInvoiceHtml } from "@/lib/invoice-print";

type InvoiceLine = {
  applicationId: string;
  candidateName: string;
  ctc: string;
  doj: string;
  department: string;
  hsnSac: string;
  feePercent: string;
  selected: boolean;
};

const fieldClassName =
  "w-full rounded-[1rem] border border-[var(--color-border)] bg-white px-4 py-3 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-dark)] focus:ring-4 focus:ring-[rgba(10,118,132,0.12)]";

const compactFieldClassName =
  "h-10 w-full rounded-xl border border-[var(--color-border)] bg-white px-3 text-xs text-[var(--color-ink)] outline-none transition focus:border-[var(--color-dark)] focus:ring-4 focus:ring-[rgba(10,118,132,0.12)]";
const compactSelectClassName = `${compactFieldClassName} pr-7`;
const compactPrimaryButtonClassName =
  "h-10 rounded-full bg-[var(--color-dark)] px-4 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(8,96,108,0.16)] transition hover:bg-[var(--color-accent-strong)] disabled:cursor-not-allowed disabled:opacity-50";
const compactSecondaryButtonClassName =
  "h-10 rounded-full border border-[var(--color-border)] bg-white px-4 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-dark)]";
const compactDangerButtonClassName =
  "h-10 rounded-full border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100";
const defaultInvoiceNotes =
  "Payment should be made within 30 days after the candidate joins your organization.";
const defaultFeePercent = "8.33";

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function toDateInputKey(value?: string) {
  const raw = String(value || "").trim();
  if (!raw) {
    return "";
  }

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const dayFirstMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dayFirstMatch) {
    const day = dayFirstMatch[1].padStart(2, "0");
    const month = dayFirstMatch[2].padStart(2, "0");
    return `${dayFirstMatch[3]}-${month}-${day}`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  return parsed.toISOString().slice(0, 10);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function parseMoney(value?: string) {
  const raw = String(value || "").toLowerCase().trim();
  if (!raw) {
    return 0;
  }

  const firstNumber = Number(raw.replace(/,/g, "").match(/\d+(\.\d+)?/)?.[0] || 0);
  if (!Number.isFinite(firstNumber)) {
    return 0;
  }

  if (raw.includes("lpa") || raw.includes("lakh") || raw.includes("lac") || /\d\s*l\b/.test(raw)) {
    return firstNumber * 100000;
  }

  if (raw.includes("cr") || raw.includes("crore")) {
    return firstNumber * 10000000;
  }

  return firstNumber;
}

function formatNumberInput(value: number) {
  return value > 0 ? String(Math.round(value)) : "";
}

function getFinancialYearRange(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00`);
  const year = date.getFullYear();
  const fiscalStartYear = date.getMonth() >= 3 ? year : year - 1;
  return {
    start: `${fiscalStartYear}-04-01`,
    end: `${fiscalStartYear + 1}-03-31`,
  };
}

function isDateKeyInRange(dateKey: string, start: string, end: string) {
  return dateKey >= start && dateKey <= end;
}

function invoiceNumber(dateKey = todayKey()) {
  const invoiceDateKey = toDateInputKey(dateKey) || todayKey();
  const { start, end } = getFinancialYearRange(invoiceDateKey);
  const invoices = typeof window === "undefined" ? [] : readFinanceInvoices();
  const maxSequence = invoices.reduce((max, invoice) => {
    const match = String(invoice.invoiceNo || "").match(/^(\d{8})(\d+)$/);
    if (!match) {
      return max;
    }

    const invoiceKey = `${match[1].slice(0, 4)}-${match[1].slice(4, 6)}-${match[1].slice(6, 8)}`;
    if (!isDateKeyInRange(invoiceKey, start, end)) {
      return max;
    }

    return Math.max(max, Number(match[2]) || 0);
  }, 0);
  const sequence = String(maxSequence + 1).padStart(3, "0");
  return `${invoiceDateKey.replaceAll("-", "")}${sequence}`;
}


function extractFeePercent(value?: string) {
  const match = String(value || "").match(/(\d+(?:\.\d+)?)\s*%/);
  return match ? match[1] : "";
}

function extractPaymentTerms(value?: string) {
  const text = String(value || "").trim();
  if (!text) {
    return "";
  }

  const paymentLine = text
    .split(/\n+/)
    .map((line) => line.trim())
    .find((line) => /payment|invoice|days/i.test(line));

  return paymentLine || "";
}

function clientFeePercent(client?: ClientRecord) {
  return extractFeePercent(client?.billingTerms) || defaultFeePercent;
}

function clientPaymentTerms(client?: ClientRecord) {
  return extractPaymentTerms(client?.billingTerms) || defaultInvoiceNotes;
}

function defaultLine(application: JobApplication, job?: JobSummary, feePercent = defaultFeePercent): InvoiceLine {
  const ctc =
    parseMoney(application.finalCtc) ||
    parseMoney(application.currentCtc) ||
    parseMoney(application.expectedCtc);
  const joinedStageDate =
    String(application.stage || "").toLowerCase() === "joined" ? application.stageDate : "";
  return {
    applicationId: application.id,
    candidateName: formatPersonName(application.candidateName),
    ctc: formatNumberInput(ctc),
    doj:
      toDateInputKey(application.dateOfJoining) ||
      toDateInputKey(joinedStageDate) ||
      toDateInputKey(application.stageUpdatedAt) ||
      todayKey(),
    department:
      job?.title ||
      application.jobTitle ||
      application.preferredRole ||
      application.currentDesignation ||
      "Recruitment placement",
    hsnSac: "998512",
    feePercent,
    selected: true,
  };
}

function lineTaxableValue(line: InvoiceLine) {
  return (parseMoney(line.ctc) * Number(line.feePercent || 0)) / 100;
}

function getDefaultBankAccount(financeBankAccounts?: FinanceBankAccountRecord[]) {
  const bankAccounts = financeBankAccounts ?? readFinanceBankAccounts();
  return bankAccounts.find((account) => account.isPrimary) || bankAccounts[0];
}

export function AdminClientInvoicesPanel({
  invoiceToLoad,
  invoiceHistory,
  isInvoiceHistoryLoading = false,
  onFinanceInvoiceChange,
}: {
  invoiceToLoad?: FinanceInvoiceRecord | null;
  invoiceHistory?: FinanceInvoiceRecord[];
  isInvoiceHistoryLoading?: boolean;
  onFinanceInvoiceChange?: () => void;
}) {
  const [token, setToken] = useState("");
  const [authType, setAuthType] = useState("");
  const [authRole, setAuthRole] = useState("");
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [bankAccounts, setBankAccounts] = useState<FinanceBankAccountRecord[]>([]);
  const [financeInvoices, setFinanceInvoices] = useState<FinanceInvoiceRecord[]>([]);
  const [selectedBankAccountId, setSelectedBankAccountId] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState(invoiceNumber);
  const [invoiceDate, setInvoiceDate] = useState(todayKey);
  const [dueDate, setDueDate] = useState(addDays(todayKey(), 30));
  const [feeStructure, setFeeStructure] = useState(defaultFeePercent);
  const [notes, setNotes] = useState(defaultInvoiceNotes);
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [clientLoadState, setClientLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [crmLoadError, setCrmLoadError] = useState("");
  const [financeLoadState, setFinanceLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isInvoiceGenerated, setIsInvoiceGenerated] = useState(false);
  const [isSavingInvoice, setIsSavingInvoice] = useState(false);
  const [generatedInvoiceId, setGeneratedInvoiceId] = useState("");

  const applyFinanceDetails = useCallback((store: FinanceStore) => {
    setFinanceInvoices(store.invoices);
    setBankAccounts(store.bankAccounts);
    const defaultAccount = store.bankAccounts.find((account) => account.isPrimary) || store.bankAccounts[0];
    setSelectedBankAccountId((current) =>
      current && store.bankAccounts.some((account) => account.id === current)
        ? current
        : defaultAccount?.id || ""
    );
  }, []);

  const loadFinanceDetails = useCallback(async (nextToken: string, requireServer = false) => {
    try {
      const store = await readFinanceStoreFromBackend(nextToken);
      applyFinanceDetails(store);
      setFinanceLoadState("ready");
      return store;
    } catch {
      setFinanceLoadState("failed");
      if (requireServer) {
        throw new Error("The finance register could not be loaded. No changes were saved. Retry loading before saving or deleting an invoice.");
      }
      return undefined;
    }
  }, [applyFinanceDetails]);

  useEffect(() => {
    const nextToken = window.localStorage.getItem("werklyAdminToken") ?? "";
    setToken(nextToken);
    setAuthType(window.localStorage.getItem("werklyAuthType") ?? "");
    setAuthRole(window.localStorage.getItem("werklyAuthRole") ?? "");
    const handleFocus = () => void loadFinanceDetails(nextToken);
    const handleFinanceStoreUpdate = () => void loadFinanceDetails(nextToken);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("storage", handleFinanceStoreUpdate);
    window.addEventListener("werkly-finance-store-updated", handleFinanceStoreUpdate);

    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("storage", handleFinanceStoreUpdate);
      window.removeEventListener("werkly-finance-store-updated", handleFinanceStoreUpdate);
    };
  }, [loadFinanceDetails]);

  useEffect(() => {
    if (token) void loadFinanceDetails(token);
  }, [token, reloadVersion, loadFinanceDetails]);

  const canDeleteInvoice =
    authType === "admin" || String(authRole).trim().toLowerCase() === "super-admin";

  useEffect(() => {
    if (generatedInvoiceId || invoiceToLoad) {
      return;
    }

    setInvoiceNo(invoiceNumberFromInvoices(financeInvoices, invoiceDate));
  }, [financeInvoices, generatedInvoiceId, invoiceDate, invoiceToLoad]);

  useEffect(() => {
    if (!token) {
      return;
    }

    setIsLoading(true);
    setClientLoadState("loading");
    setCrmLoadError("");
    const controller = new AbortController();
    const load = async <T,>(key: string): Promise<T[]> => {
      const response = await fetch(`/api/admin/${key}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) throw new Error(String(response.status));
      const result = await response.json();
      if (!Array.isArray(result?.[key])) throw new Error("Unexpected response");
      return result[key] as T[];
    };
    const clientsRequest = load<ClientRecord>("clients").then(
      (records) => {
        if (!controller.signal.aborted) {
          setClients(records);
          setClientLoadState("ready");
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setClientLoadState("failed");
        throw error;
      }
    );
    void Promise.allSettled([
      clientsRequest,
      load<JobApplication>("applications"),
      load<JobSummary>("jobs"),
    ]).then(([clientsResult, applicationsResult, jobsResult]) => {
      if (controller.signal.aborted) return;
      if (applicationsResult.status === "fulfilled") setApplications(applicationsResult.value);
      if (jobsResult.status === "fulfilled") setJobs(jobsResult.value);
      const failed = [
        clientsResult.status === "rejected" ? "clients" : "",
        applicationsResult.status === "rejected" ? "applications" : "",
        jobsResult.status === "rejected" ? "jobs" : "",
      ].filter(Boolean);
      setCrmLoadError(failed.join(", "));
      setIsLoading(false);
    });
    return () => controller.abort();
  }, [token, reloadVersion]);

  const joinedApplications = useMemo(
    () =>
      applications.filter(
        (application) => String(application.stage || "").toLowerCase() === "joined"
      ),
    [applications]
  );

  const onboardedClients = useMemo(
    () =>
      clients.filter((client) => {
        const onboardingStatus = String(client.onboardingStatus || "").toLowerCase();
        const followUpStatus = String(client.followUpStatus || "").toLowerCase();
        return onboardingStatus === "onboarded" || followUpStatus === "on-boarded";
      }),
    [clients]
  );

  const visibleClients = onboardedClients;

  const selectedClient = useMemo(() => {
    const visibleClient = visibleClients.find((client) => client.id === selectedClientId);
    if (visibleClient) {
      return visibleClient;
    }

    if (invoiceToLoad?.clientId === selectedClientId) {
      const fallbackClient: ClientRecord = {
        id: invoiceToLoad.clientId,
        companyName: invoiceToLoad.clientName,
        contactPerson: "",
        gstNumber: invoiceToLoad.clientGstNumber,
        cinNumber: invoiceToLoad.clientCinNumber,
        panNumber: invoiceToLoad.clientPanNumber,
        communicationAddress: invoiceToLoad.clientAddress,
        state: invoiceToLoad.clientState || "",
        status: "active",
        onboardingStatus: "onboarded",
        followUpStatus: "on-boarded",
        linkedJobsCount: 0,
        linkedJobs: [],
        createdAt: invoiceToLoad.generatedAt,
      };
      return fallbackClient;
    }

    return undefined;
  }, [invoiceToLoad, selectedClientId, visibleClients]);

  useEffect(() => {
    if (generatedInvoiceId || !selectedClient) {
      return;
    }

    const nextFeePercent = clientFeePercent(selectedClient);
    setFeeStructure(nextFeePercent);
    setNotes(clientPaymentTerms(selectedClient));
  }, [generatedInvoiceId, selectedClient]);

  const selectedBankAccount = useMemo(
    () =>
      bankAccounts.find((account) => account.id === selectedBankAccountId) ||
      bankAccounts.find((account) => account.isPrimary) ||
      bankAccounts[0],
    [bankAccounts, selectedBankAccountId]
  );

  const clientJoinedApplications = useMemo(() => {
    if (!selectedClient) {
      return [];
    }

    const selectedClientName = selectedClient.companyName.trim().toLowerCase();
    const selectedClientJobs = new Set(
      jobs.filter((job) => job.clientId === selectedClient.id).map((job) => job.id)
    );

    return joinedApplications.filter((application) => {
      if (application.clientId === selectedClient.id) {
        return true;
      }

      if (selectedClientJobs.has(application.jobId)) {
        return true;
      }

      return String(application.clientName || "").trim().toLowerCase() === selectedClientName;
    });
  }, [jobs, joinedApplications, selectedClient]);

  useEffect(() => {
    if (generatedInvoiceId) {
      return;
    }

    setLines(
      clientJoinedApplications.map((application) =>
        defaultLine(
          application,
          jobs.find((job) => job.id === application.jobId),
          feeStructure || clientFeePercent(selectedClient)
        )
      )
    );
    setIsInvoiceGenerated(false);
    setMessage("");
  }, [clientJoinedApplications, feeStructure, generatedInvoiceId, jobs, selectedClient]);

  useEffect(() => {
    if (
      !isLoading &&
      !crmLoadError &&
      !generatedInvoiceId &&
      selectedClientId &&
      !visibleClients.some((client) => client.id === selectedClientId)
    ) {
      setSelectedClientId("");
    }
  }, [crmLoadError, generatedInvoiceId, isLoading, selectedClientId, visibleClients]);

  useEffect(() => {
    if (!invoiceToLoad) {
      return;
    }

    setSelectedClientId(invoiceToLoad.clientId);
    setInvoiceNo(invoiceToLoad.invoiceNo);
    setInvoiceDate(toDateInputKey(invoiceToLoad.invoiceDate) || todayKey());
    setDueDate(toDateInputKey(invoiceToLoad.dueDate) || addDays(toDateInputKey(invoiceToLoad.invoiceDate) || todayKey(), 30));
    setSelectedBankAccountId(invoiceToLoad.bankAccountId || "");
    setFeeStructure(invoiceToLoad.feeStructure || invoiceToLoad.lines[0]?.feePercent || defaultFeePercent);
    setNotes(invoiceToLoad.notes || "");
    setLines(
      invoiceToLoad.lines.map((line, index) => ({
        applicationId: line.applicationId || `${invoiceToLoad.id}-${index}`,
        candidateName: line.candidateName,
        ctc: line.ctc,
        doj: toDateInputKey(line.doj) || todayKey(),
        department: line.department,
        hsnSac: line.hsnSac || "998512",
        feePercent: line.feePercent || "8.33",
        selected: true,
      }))
    );
    setGeneratedInvoiceId(invoiceToLoad.id);
    setIsInvoiceGenerated(true);
    setError("");
    setMessage(`Loaded invoice ${invoiceToLoad.invoiceNo}. You can review, edit, print, or regenerate it.`);
  }, [invoiceToLoad]);

  const totals = useMemo(() => {
    const selectedLines = lines.filter((line) => line.selected);
    const taxable = selectedLines.reduce((sum, line) => sum + lineTaxableValue(line), 0);
    const gst = calculateGstBreakup(taxable, selectedClient?.state);
    return {
      count: selectedLines.length,
      taxable,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      total: Math.round(gst.total),
    };
  }, [lines, selectedClient?.state]);

  function updateLine(applicationId: string, patch: Partial<InvoiceLine>) {
    setIsInvoiceGenerated(false);
    setMessage("");
    setLines((current) =>
      current.map((line) => (line.applicationId === applicationId ? { ...line, ...patch } : line))
    );
  }

  function missingInvoiceDetails() {
    const missing: string[] = [];

    if (!selectedClient) {
      return ["Client"];
    }

    if (!selectedClient.gstNumber?.trim()) {
      missing.push("Client GST number");
    }
    if (!selectedClient.communicationAddress?.trim()) {
      missing.push("Client communication address");
    }
    if (!selectedClient.state?.trim()) {
      missing.push("Client state");
    }
    return missing;
  }

  function validateInvoiceReady() {
    if (isLoading || crmLoadError) {
      setError("Wait for CRM data to load or use Retry loading before generating an invoice.");
      return false;
    }
    if (!selectedClient || totals.count === 0) {
      setError("Select a client and at least one joined candidate before generating invoice.");
      setMessage("");
      return false;
    }

    const missing = missingInvoiceDetails();
    if (missing.length > 0) {
      setMessage("");
      setError(`Cannot generate invoice. Please add: ${missing.join(", ")}.`);
      return false;
    }

    setError("");
    return true;
  }

  function buildFinanceInvoiceId(clientId: string) {
    return `${invoiceNo.trim() || invoiceNumber()}-${clientId}`;
  }

  function resetInvoiceForm(nextInvoices: FinanceInvoiceRecord[]) {
    const nextInvoiceDate = todayKey();
    setSelectedClientId("");
    setInvoiceDate(nextInvoiceDate);
    setDueDate(addDays(nextInvoiceDate, 30));
    setInvoiceNo(invoiceNumberFromInvoices(nextInvoices, nextInvoiceDate));
    setFeeStructure(defaultFeePercent);
    setNotes(defaultInvoiceNotes);
    setLines([]);
    setGeneratedInvoiceId("");
    setIsInvoiceGenerated(false);
  }

  async function pushInvoiceToFinance(invoiceClient: ClientRecord) {
    const selectedLines = lines.filter((line) => line.selected);
    const financeInvoiceId = buildFinanceInvoiceId(invoiceClient.id);
    const store = await loadFinanceDetails(token, true);
    if (!store) throw new Error("Unable to load the shared finance register.");
    const existingInvoice = store.invoices.find((invoice) => invoice.id === financeInvoiceId);
    const editingId = generatedInvoiceId || invoiceToLoad?.id;
    const sameNumber = store.invoices.find((invoice) => String(invoice.invoiceNo || "").trim().toLowerCase() === invoiceNo.trim().toLowerCase());
    if ((existingInvoice && existingInvoice.id !== editingId) ||
        (sameNumber && sameNumber.id !== financeInvoiceId)) {
      throw new Error("This invoice number is already in use. Review the shared invoice register and use a new number.");
    }
    const defaultBankAccount = selectedBankAccount || getDefaultBankAccount(store.bankAccounts);
    const generatedBy =
      window.localStorage.getItem("werklyAdminEmail") ||
      window.localStorage.getItem("werklyAuthName") ||
      authRole ||
      authType ||
      "Werkly User";

    const nextInvoice: FinanceInvoiceRecord = {
      id: financeInvoiceId,
      invoiceNo,
      invoiceDate,
      dueDate,
      clientId: invoiceClient.id,
      clientName: invoiceClient.companyName,
      clientGstNumber: invoiceClient.gstNumber || "",
      clientCinNumber: invoiceClient.cinNumber || "",
      clientPanNumber: invoiceClient.panNumber || "",
      clientAddress: invoiceClient.communicationAddress || invoiceClient.branch || "",
      clientState: invoiceClient.state || "",
      taxable: totals.taxable,
      cgst: totals.cgst,
      sgst: totals.sgst,
      igst: totals.igst,
      total: totals.total,
      feeStructure,
      notes,
      status: "generated",
      generatedAt: new Date().toISOString(),
      generatedBy,
      paymentStatus: existingInvoice?.paymentStatus || "unpaid",
      amountReceived: existingInvoice?.amountReceived || 0,
      paymentDate: existingInvoice?.paymentDate || "",
      paymentMode: existingInvoice?.paymentMode || "Bank Transfer",
      paymentReference: existingInvoice?.paymentReference || "",
      paymentNotes: existingInvoice?.paymentNotes || "",
      bankAccountId: selectedBankAccount?.id || existingInvoice?.bankAccountId || defaultBankAccount?.id || "",
      lines: selectedLines.map((line) => {
        const taxable = lineTaxableValue(line);
        const gst = calculateGstBreakup(taxable, invoiceClient.state);
        return {
          applicationId: line.applicationId,
          candidateName: line.candidateName,
          ctc: line.ctc,
          doj: line.doj,
          department: line.department,
          hsnSac: line.hsnSac,
          feePercent: line.feePercent,
          taxable,
          cgst: gst.cgst,
          sgst: gst.sgst,
          igst: gst.igst,
          amount: gst.total,
        };
      }),
    };
    const nextStore: FinanceStore = {
      ...store,
      invoices: [nextInvoice, ...store.invoices.filter((invoice) => invoice.id !== financeInvoiceId)],
    };
    const savedStore = await writeFinanceStoreToBackend(nextStore, token);
    setFinanceInvoices(savedStore.invoices);
    setBankAccounts(savedStore.bankAccounts);
    setGeneratedInvoiceId(financeInvoiceId);
    onFinanceInvoiceChange?.();
  }

  async function handleGenerateInvoice() {
    if (isSavingInvoice) return;
    if (!validateInvoiceReady()) {
      setIsInvoiceGenerated(false);
      return;
    }

    if (!selectedClient) {
      setError("Select a client before generating invoice.");
      return;
    }

    setIsSavingInvoice(true);
    setMessage("");
    try {
      await pushInvoiceToFinance(selectedClient);
      setIsInvoiceGenerated(true);
      setMessage("Invoice generated and saved. Use Print to print or save it as PDF, or New Invoice to start another invoice.");
    } catch (saveError) {
      setIsInvoiceGenerated(false);
      setError(saveError instanceof Error ? saveError.message : "Unable to save invoice.");
    } finally {
      setIsSavingInvoice(false);
    }
  }

  async function handleDeleteGeneratedInvoice() {
    if (!canDeleteInvoice) {
      setError("Only admin users can delete generated invoices.");
      return;
    }

    const confirmed = window.confirm(
      `Delete generated invoice "${invoiceNo}"? You can regenerate it again from the current details.`
    );
    if (!confirmed) {
      return;
    }

    try {
      const store = await loadFinanceDetails(token, true);
      if (!store) throw new Error("Unable to load the shared finance register.");
      const invoiceId = generatedInvoiceId || buildFinanceInvoiceId(selectedClientId);
      const savedStore = await writeFinanceStoreToBackend(
        {
          ...store,
          invoices: store.invoices.filter((invoice) => invoice.id !== invoiceId),
          income: store.income.filter((item) => item.id !== `invoice-income-${invoiceId}`),
        },
        token
      );
      setFinanceInvoices(savedStore.invoices);
      setBankAccounts(savedStore.bankAccounts);
      setIsInvoiceGenerated(false);
      setGeneratedInvoiceId("");
      onFinanceInvoiceChange?.();
      setMessage("Generated invoice deleted from Finance. Review the details and generate again when ready.");
      setError("");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete invoice.");
    }
  }

  async function generateInvoice() {
    if (!isInvoiceGenerated) {
      setError("Please generate the invoice before printing.");
      return;
    }

    if (!validateInvoiceReady()) {
      setIsInvoiceGenerated(false);
      return;
    }
    const invoiceClient = selectedClient;
    if (!invoiceClient) {
      setError("Select a client before generating invoice.");
      setIsInvoiceGenerated(false);
      return;
    }

    const html = buildPrintableInvoiceHtml({
      invoiceNo,
      invoiceDate,
      dueDate,
      selectedClient: invoiceClient,
      bankAccount: selectedBankAccount || getDefaultBankAccount(bankAccounts),
      lines,
      notes,
    });

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setError("Popup blocked. Please allow popups to print the invoice.");
      return;
    }
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
    setMessage("Invoice generated. Need changes? Edit the invoice fields and print again.");
  }

  if (!token) {
    return (
      <section className="accent-card p-7">
        <p className="text-sm text-[var(--color-muted)]">Please sign in again to generate invoices.</p>
      </section>
    );
  }

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,28%)]">
      <div className="min-w-0 space-y-6">
      <section className="accent-card min-w-0 p-4 sm:p-6">
        <h2 className="text-2xl font-semibold text-[var(--color-ink)]">Generate Invoice</h2>

        {(crmLoadError || financeLoadState === "failed") && (
          <div role="alert" className="mt-5 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            {crmLoadError && <p>Could not load CRM {crmLoadError}. Invoice generation needs all CRM data; previously saved invoices are loaded separately.</p>}
            {financeLoadState === "failed" && <p>Could not load the shared finance register or bank details. Retry before saving changes.</p>}
            <button type="button" disabled={isLoading} className="rounded border px-3 py-2 font-semibold disabled:opacity-50" onClick={() => setReloadVersion((value) => value + 1)}>Retry loading</button>
          </div>
        )}
        {error ? (
          <p className="mt-5 rounded-[1rem] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="mt-5 rounded-[1rem] border border-[rgba(10,118,132,0.18)] bg-[rgba(10,118,132,0.06)] px-4 py-3 text-sm font-medium text-[var(--color-dark)]">
            {message}
          </p>
        ) : null}

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 [&>label]:min-w-0">
          <label className="space-y-1.5 xl:col-span-2">
            <span className="section-eyebrow">Client</span>
            <select
              className={compactSelectClassName}
              value={selectedClientId}
              onChange={(event) => {
                setSelectedClientId(event.target.value);
                setGeneratedInvoiceId("");
                setIsInvoiceGenerated(false);
                setMessage("");
              }}
              disabled={clientLoadState !== "ready"}
            >
              <option value="">
                {clientLoadState === "loading" ? "Loading clients…" : clientLoadState === "failed" ? "Unable to load clients" : "Select onboarded client"}
              </option>
              {invoiceToLoad?.clientId === selectedClientId &&
              !visibleClients.some((client) => client.id === selectedClientId) ? (
                <option value={invoiceToLoad.clientId}>{invoiceToLoad.clientName} - Generated invoice</option>
              ) : null}
              {visibleClients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.companyName} - Onboarded
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 xl:col-span-2">
            <span className="section-eyebrow">Werkly Bank Account</span>
            <select
              className={compactSelectClassName}
              value={selectedBankAccountId}
              onChange={(event) => {
                setSelectedBankAccountId(event.target.value);
                setIsInvoiceGenerated(false);
                setMessage("");
              }}
            >
              <option value="">
                {bankAccounts.length > 0 ? "Select bank account" : financeLoadState === "loading" ? "Loading bank details…" : financeLoadState === "failed" ? "Unable to verify bank details" : "No bank account loaded"}
              </option>
              {bankAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {formatFinanceBankAccountLabel(account)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="section-eyebrow">Invoice Date</span>
            <input
              type="date"
              className={compactFieldClassName}
              value={invoiceDate}
              onChange={(event) => {
                setInvoiceDate(event.target.value);
                setDueDate(addDays(event.target.value, 30));
                setInvoiceNo(invoiceNumberFromInvoices(financeInvoices, event.target.value));
                setIsInvoiceGenerated(false);
                setMessage("");
              }}
            />
          </label>
          <label className="space-y-1.5">
            <span className="section-eyebrow">Due Date</span>
            <input
              type="date"
              className={compactFieldClassName}
              value={dueDate}
              onChange={(event) => {
                setDueDate(event.target.value);
                setIsInvoiceGenerated(false);
                setMessage("");
              }}
            />
          </label>
          <label className="space-y-1.5">
            <span className="section-eyebrow">Invoice #</span>
            <input
              className={compactFieldClassName}
              value={invoiceNo}
              onChange={(event) => {
                setInvoiceNo(event.target.value);
                setIsInvoiceGenerated(false);
                setMessage("");
              }}
            />
          </label>
          <label className="space-y-1.5">
            <span className="section-eyebrow">Fee Structure</span>
            <input
              className={compactFieldClassName}
              value={feeStructure}
              onChange={(event) => {
                const nextFee = event.target.value;
                setFeeStructure(nextFee);
                setLines((current) =>
                  current.map((line) => ({ ...line, feePercent: extractFeePercent(nextFee) || nextFee }))
                );
                setIsInvoiceGenerated(false);
                setMessage("");
              }}
              placeholder="8.33 or 8.33% of CTC"
            />
          </label>
        </div>
      </section>

      <section className="accent-card min-w-0 p-4 sm:p-6">
        <h3 className="text-xl font-semibold text-[var(--color-ink)]">Invoice Items</h3>

        <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--color-line)]" role="region" aria-label="Invoice items" tabIndex={0}>
          <table className="min-w-[1040px] w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[rgba(10,118,132,0.08)] text-xs uppercase tracking-[0.18em] text-[var(--color-muted)]">
                {[
                  "S.No",
                  "Candidate",
                  "CTC",
                  "DOJ from Stage",
                  "Job Details",
                  "Agreement %",
                  "Taxable",
                  "GST",
                  "Amount",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-semibold">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] bg-white">
              {selectedClient && !generatedInvoiceId && isLoading ? (
                <tr>
                  <td className="px-4 py-8 text-center text-[var(--color-muted)]" colSpan={9}>
                    <span role="status">Loading invoice items…</span>
                  </td>
                </tr>
              ) : lines.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-center text-[var(--color-muted)]" colSpan={9}>
                    {selectedClient
                      ? "No joined candidates found for this client yet."
                      : "Select a client to load joined candidate fillups."}
                  </td>
                </tr>
              ) : (
                lines.map((line) => {
                  const taxable = lineTaxableValue(line);
                  const gst = calculateGstBreakup(taxable, selectedClient?.state);
                  const amount = gst.total;
                  return (
                    <tr key={line.applicationId} className={!line.selected ? "opacity-55" : ""}>
                      <td className="px-4 py-4">
                        <input
                          type="checkbox"
                          checked={line.selected}
                          onChange={(event) =>
                            updateLine(line.applicationId, { selected: event.target.checked })
                          }
                          className="h-4 w-4 accent-[var(--color-dark)]"
                        />
                      </td>
                      <td className="px-4 py-4 font-semibold text-[var(--color-ink)]">
                        {line.candidateName}
                      </td>
                      <td className="px-4 py-4">
                        <input
                          className="w-32 rounded-xl border border-[var(--color-border)] px-3 py-2"
                          value={line.ctc}
                          onChange={(event) => updateLine(line.applicationId, { ctc: event.target.value })}
                        />
                      </td>
                      <td className="px-4 py-4">
                        <input
                          type="date"
                          className="w-40 rounded-xl border border-[var(--color-border)] px-3 py-2"
                          value={line.doj}
                          onChange={(event) => updateLine(line.applicationId, { doj: event.target.value })}
                        />
                      </td>
                      <td className="px-4 py-4">
                        <input
                          className="w-44 rounded-xl border border-[var(--color-border)] px-3 py-2"
                          value={line.department}
                          onChange={(event) =>
                            updateLine(line.applicationId, { department: event.target.value })
                          }
                        />
                      </td>
                      <td className="px-4 py-4">
                        <input
                          className="w-24 rounded-xl border border-[var(--color-border)] px-3 py-2"
                          value={line.feePercent}
                          onChange={(event) =>
                            updateLine(line.applicationId, { feePercent: event.target.value })
                          }
                        />
                      </td>
                      <td className="px-4 py-4">{formatCurrency(taxable)}</td>
                      <td className="px-4 py-4">{formatCurrency(gst.igst || gst.cgst + gst.sgst)}</td>
                      <td className="px-4 py-4 font-semibold text-[var(--color-ink)]">
                        {formatCurrency(amount)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
          <label className="min-w-0 space-y-2">
            <span className="section-eyebrow">Payment Terms / Invoice Notes</span>
            <textarea
              className={`${fieldClassName} min-h-[96px] resize-y`}
              placeholder={defaultInvoiceNotes}
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
                setIsInvoiceGenerated(false);
                setMessage("");
              }}
            />
          </label>
          <div className="rounded-[1rem] border border-[var(--color-border)] bg-[rgba(255,252,247,0.8)] p-5">
            <div className="flex justify-between py-2 text-sm">
              <span>Taxable Amount</span>
              <strong>{formatCurrency(totals.taxable)}</strong>
            </div>
            <div className="flex justify-between py-2 text-sm">
              <span>GST Type</span>
              <strong>{totals.igst > 0 ? "IGST 18%" : "CGST 9% + SGST 9%"}</strong>
            </div>
            {totals.igst > 0 ? (
              <div className="flex justify-between py-2 text-sm">
                <span>IGST 18%</span>
                <strong>{formatCurrency(totals.igst)}</strong>
              </div>
            ) : (
              <>
                <div className="flex justify-between py-2 text-sm">
                  <span>CGST 9%</span>
                  <strong>{formatCurrency(totals.cgst)}</strong>
                </div>
                <div className="flex justify-between py-2 text-sm">
                  <span>SGST 9%</span>
                  <strong>{formatCurrency(totals.sgst)}</strong>
                </div>
              </>
            )}
            <div className="mt-3 flex justify-between border-t border-[var(--color-border)] pt-4 text-base">
              <span className="font-semibold">Amount Payable</span>
              <strong>{formatCurrency(totals.total)}</strong>
            </div>
            <div className="mt-5 border-t border-[var(--color-border)] pt-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  className={`${compactPrimaryButtonClassName} ${isInvoiceGenerated ? "" : "sm:col-span-2"}`}
                  onClick={() => void handleGenerateInvoice()}
                  disabled={isSavingInvoice || isLoading || Boolean(crmLoadError) || !selectedClient || totals.count === 0}
                >
                  {isSavingInvoice ? "Saving Invoice…" : "Generate Invoice"}
                </button>
                {isInvoiceGenerated ? (
                  <button
                    type="button"
                    className={compactSecondaryButtonClassName}
                    onClick={() => generateInvoice()}
                  >
                    Print
                  </button>
                ) : null}
                {isInvoiceGenerated && canDeleteInvoice ? (
                  <button
                    type="button"
                    className={`${compactDangerButtonClassName} sm:col-span-2`}
                    onClick={() => void handleDeleteGeneratedInvoice()}
                  >
                    Delete Invoice
                  </button>
                ) : null}
                {isInvoiceGenerated ? (
                  <button type="button" className={compactSecondaryButtonClassName} disabled={isSavingInvoice} onClick={() => { resetInvoiceForm(financeInvoices); setMessage(""); setError(""); }}>
                    New Invoice
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>
      </div>
      <aside aria-labelledby="company-invoice-history-heading" className="accent-card min-w-0 self-start p-4 sm:p-6 xl:sticky xl:top-24">
        <h2 id="company-invoice-history-heading" className="text-xl font-semibold">Previous Invoices</h2>
        {!selectedClient ? (
          <p className="muted-copy mt-3 text-sm">Select a company to see its invoice history.</p>
        ) : (
          <>
            <p className="muted-copy mt-2 break-words text-sm">{selectedClient.companyName}</p>
            {isInvoiceHistoryLoading || financeLoadState === "loading" ? (
              <p role="status" className="muted-copy mt-4 text-sm">Loading invoice history…</p>
            ) : financeLoadState === "failed" ? (
              <p className="muted-copy mt-4 text-sm">Unable to load invoice history.</p>
            ) : (
              <CompanyInvoiceHistory invoices={invoiceHistory ?? financeInvoices} clientId={selectedClient.id} />
            )}
          </>
        )}
      </aside>
    </div>
  );
}

function CompanyInvoiceHistory({ invoices, clientId }: { invoices: FinanceInvoiceRecord[]; clientId: string }) {
  const companyInvoices = invoices
    .filter((invoice) => invoice.clientId === clientId)
    .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.generatedAt.localeCompare(a.generatedAt));

  if (!companyInvoices.length) {
    return <p className="muted-copy mt-4 text-sm">No previous invoices for this company.</p>;
  }

  return (
    <ul className="mt-4 max-h-[36rem] divide-y divide-[var(--color-line)] overflow-y-auto" aria-label="Previous company invoices">
      {companyInvoices.map((invoice) => (
        <li key={invoice.id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-3 text-sm">
          <div className="min-w-0 break-words">
            <p className="font-semibold">{invoice.invoiceNo}</p>
            <p className="muted-copy mt-1"><time dateTime={invoice.invoiceDate}>{invoice.invoiceDate}</time></p>
          </div>
          <div className="text-right">
            <p className="font-semibold">{formatCurrency(invoice.total)}</p>
            <p className="muted-copy mt-1 capitalize">{invoice.paymentStatus ?? "unpaid"}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

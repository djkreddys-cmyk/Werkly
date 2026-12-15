import { query } from "./db.js";

const collections = ["invoices", "bankAccounts", "income", "expenditure"];

export class FinanceConflictError extends Error {}

export function normalizeFinanceRecords(value) {
  if (!value || typeof value !== "object") throw new TypeError("Finance records are required.");
  return Object.fromEntries(collections.map((key) => {
    const rows = value[key];
    if (!Array.isArray(rows)) throw new TypeError(`Invalid finance collection: ${key}.`);
    const ids = new Set();
    for (const row of rows) {
      if (!row || typeof row.id !== "string" || !row.id.trim() || ids.has(row.id)) {
        throw new TypeError(`Missing or duplicate record ID in ${key}.`);
      }
      ids.add(row.id);
    }
    return [key, rows];
  }));
}

export async function ensureFinanceSchema() {
  await query(`create table if not exists crm_finance_register (
    id integer primary key check (id = 1),
    revision integer not null default 0,
    records jsonb not null,
    updated_at timestamptz not null default now()
  )`);
  await query(
    "insert into crm_finance_register (id, records) values (1, $1::jsonb) on conflict (id) do nothing",
    [JSON.stringify(Object.fromEntries(collections.map((key) => [key, []])))],
  );
}

export async function readFinanceRegister() {
  const { rows: [row] } = await query("select revision, records from crm_finance_register where id = 1");
  if (!row) throw new Error("Finance register is unavailable.");
  return { ...row.records, revision: row.revision };
}

export async function writeFinanceRegister(value) {
  if (!Number.isSafeInteger(value?.revision) || value.revision < 0) {
    throw new FinanceConflictError("Refresh the finance register before saving.");
  }
  const records = normalizeFinanceRecords(value);
  const { rows: [row] } = await query(
    `update crm_finance_register
       set records = $1::jsonb, revision = revision + 1, updated_at = now()
       where id = 1 and revision = $2
       returning records, revision`,
    [JSON.stringify(records), value.revision],
  );
  if (!row) throw new FinanceConflictError("Finance records changed in another tab or device. Refresh and reapply your change.");
  return { ...row.records, revision: row.revision };
}

export function mergeRecoveredFinanceRecords(current, backup) {
  const recovered = normalizeFinanceRecords(backup);
  const currentInvoiceNumbers = new Map(current.invoices
    .filter((invoice) => invoice.invoiceNo)
    .map((invoice) => [String(invoice.invoiceNo).trim().toLowerCase(), invoice.id]));
  let added = 0;
  const merged = Object.fromEntries(collections.map((key) => {
    const existing = current[key];
    const ids = new Set(existing.map((row) => row.id));
    const newRows = recovered[key].filter((row) => {
      if (ids.has(row.id)) return false;
      if (key === "invoices" && row.invoiceNo) {
        const number = String(row.invoiceNo).trim().toLowerCase();
        if (currentInvoiceNumbers.has(number)) {
          throw new FinanceConflictError("A recovery invoice number matches a different server invoice. No records were imported; review the invoice numbers first.");
        }
        currentInvoiceNumbers.set(number, row.id);
      }
      return true;
    });
    added += newRows.length;
    return [key, [...existing, ...newRows]];
  }));
  return { ...merged, revision: current.revision, added };
}

export async function importFinanceRecovery(backup) {
  const current = await readFinanceRegister();
  const merged = mergeRecoveredFinanceRecords(current, backup);
  if (!merged.added) return { ...current, importedCount: 0 };
  return { ...await writeFinanceRegister(merged), importedCount: merged.added };
}

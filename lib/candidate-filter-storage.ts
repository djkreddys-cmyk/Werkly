export function candidateFilterStorageScope() {
  if (typeof window === "undefined") return "";
  const storage = window.localStorage;
  if (!storage.getItem("werklyAdminToken")) return "";
  const employeeCode = storage.getItem("werklyEmployeeCode")?.trim().toLowerCase();
  const email = storage.getItem("werklyAdminEmail")?.trim().toLowerCase();
  if (employeeCode) return `werklyCandidateFilters:employee:${encodeURIComponent(employeeCode)}`;
  const type = storage.getItem("werklyAuthType");
  return email && (type === "admin" || type === "employee")
    ? `werklyCandidateFilters:${type}:${encodeURIComponent(email)}`
    : "";
}

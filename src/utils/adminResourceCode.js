function formatCode(id, prefix) {
  const value = String(id ?? "");
  return /^[0-9a-f]{24}$/i.test(value) ? `${prefix}-${value.slice(-6).toUpperCase()}` : null;
}

export function formatProviderCode(id) {
  return formatCode(id, "PR");
}

export function formatUserCode(id) {
  return formatCode(id, "US");
}

export function getAuditResourceCode(log) {
  switch (log.resource_type?.toLowerCase()) {
    case "provider":
      return formatProviderCode(log.resource_id);
    case "user":
      return formatUserCode(log.resource_id);
    default:
      return null;
  }
}

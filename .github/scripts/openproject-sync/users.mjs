export function parseUsers(text, log) {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    log('::warning::OPENPROJECT_USERS is not valid JSON, nobody will be assigned');
    return {};
  }
}

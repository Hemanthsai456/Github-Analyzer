export const SETTINGS_UPDATED_EVENT = "ga-settings-updated";

const GEMINI_KEY_STORAGE = "ga_gemini_api_key";
const GITHUB_TOKEN_STORAGE = "ga_github_token";
const INCLUDE_PRIVATE_STORAGE = "ga_include_private_aggregate";

export interface ClientSettings {
  geminiApiKey: string;
  githubToken: string;
  includePrivateAggregate: boolean;
}

export function loadClientSettings(): ClientSettings {
  if (typeof window === "undefined") {
    return { geminiApiKey: "", githubToken: "", includePrivateAggregate: false };
  }
  return {
    geminiApiKey: window.localStorage.getItem(GEMINI_KEY_STORAGE) ?? "",
    // Keep GitHub PAT in sessionStorage so it clears when the tab closes.
    githubToken: window.sessionStorage.getItem(GITHUB_TOKEN_STORAGE) ?? "",
    includePrivateAggregate:
      window.sessionStorage.getItem(INCLUDE_PRIVATE_STORAGE) === "true",
  };
}

export function saveGeminiApiKey(key: string) {
  if (typeof window === "undefined") return;
  const trimmed = key.trim();
  if (trimmed) window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
  else window.localStorage.removeItem(GEMINI_KEY_STORAGE);
  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
}

export function saveGithubToken(token: string) {
  if (typeof window === "undefined") return;
  const trimmed = token.trim();
  if (trimmed) window.sessionStorage.setItem(GITHUB_TOKEN_STORAGE, trimmed);
  else window.sessionStorage.removeItem(GITHUB_TOKEN_STORAGE);
  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
}

export function saveIncludePrivateAggregate(enabled: boolean) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(INCLUDE_PRIVATE_STORAGE, enabled ? "true" : "false");
  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
}

export function clearClientSettings() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(GEMINI_KEY_STORAGE);
  window.sessionStorage.removeItem(GITHUB_TOKEN_STORAGE);
  window.sessionStorage.removeItem(INCLUDE_PRIVATE_STORAGE);
  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
}

const KEY = "myjourny:host-last-saved-listing";

/** The listing the host just saved and left, so Experiences can show it first. Per tab; lost with it. */
export function rememberSavedListing(id: string) {
  try {
    window.sessionStorage.setItem(KEY, id);
  } catch {
    // Without storage it just isn't pinned.
  }
}

export function lastSavedListing(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

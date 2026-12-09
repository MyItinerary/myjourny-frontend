// Where to land once the taste quiz is done. A results page that sends someone to the quiz saves itself here,
// and the quiz's last screen goes back to it instead of the home page. Session storage, so a stale page from
// another visit never takes over.
const KEY = "myjourny:quiz-return";

/** Only paths on this site: "/categories/x?subcategory=y", never "//evil.example" or "https://…". */
export function isSafeReturnPath(path: string | null | undefined): path is string {
  return !!path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");
}

export function rememberQuizReturn(path: string): void {
  if (!isSafeReturnPath(path)) return;
  try {
    window.sessionStorage.setItem(KEY, path);
  } catch {
    // Storage blocked: the quiz ends on the home page as before.
  }
}

/** The saved page, read once and forgotten; null when there's none. */
export function takeQuizReturn(): string | null {
  try {
    const path = window.sessionStorage.getItem(KEY);
    window.sessionStorage.removeItem(KEY);
    return isSafeReturnPath(path) ? path : null;
  } catch {
    return null;
  }
}

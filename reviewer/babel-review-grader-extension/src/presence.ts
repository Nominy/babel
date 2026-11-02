export const EXTENSION_ID_ATTR = 'data-babel-review-grader-extension-id';
export const EXTENSION_VERSION_ATTR = 'data-babel-review-grader-version';

/** Marks `<html>` with this extension's ID and version so Babel Workflow Helper can list it. */
export function publishPresence(
  root: Element = document.documentElement,
  runtime: Pick<typeof chrome.runtime, 'id' | 'getManifest'> | undefined = globalThis.chrome?.runtime
): void {
  if (!runtime?.id) return;
  root.setAttribute(EXTENSION_ID_ATTR, runtime.id);
  root.setAttribute(EXTENSION_VERSION_ATTR, runtime.getManifest().version);
}

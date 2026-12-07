// Paths as the tool shows them: with '/' on every OS, relative to the root when they are inside it.
import path from 'node:path';

/** A path with '/' separators. */
export const posix = (value: string): string => value.split(path.sep).join('/');

/**
 * True when a path from `path.relative` leaves the folder it is relative to: it is `..`, starts
 * with `../`, or is absolute (another drive on Windows). A name such as `..notes.json` stays inside.
 */
export function isOutside(relative: string): boolean {
  const shown = posix(relative);
  return shown === '..' || shown.startsWith('../') || path.isAbsolute(relative);
}

/** A file as it is shown to the user: relative to the root when it is inside it, else absolute. Always with '/'. */
export function shownPath(root: string, file: string): string {
  const relative = path.relative(root, file);
  return isOutside(relative) ? posix(file) : posix(relative);
}

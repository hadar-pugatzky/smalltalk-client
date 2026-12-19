import { HttpErrorResponse } from '@angular/common/http';

/** The server could not be reached or failed: no connection (status 0) or a 5xx, from it or from the dev proxy in front of it. */
export function isServerUnreachable(error: unknown): boolean {
  return error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
}

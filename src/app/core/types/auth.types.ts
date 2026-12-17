import { CallState } from './search.types';

/** A user of the app, as the server's verified token describes them (`FullVerifiedToken`). */
export type User = {
  username: string;
  fullName: string;
  email: string;
  groups: string[];
  firstName: string;
  lastName: string;
  displayName: string;
  uniqueId: string;
};

/** The signed-in user, as `GET /auth/me` returns it. */
export type CurrentUser = User & {
  /** ids of the applications the user may see */
  allowedApps: string[];
};

export type PermissionsState = CurrentUser & { callState: CallState };

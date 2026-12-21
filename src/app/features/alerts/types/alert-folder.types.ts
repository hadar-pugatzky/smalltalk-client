/** An alert's name, with how many messages it caught. `name` is `null` for the folder of all the alerts. */
export type AlertFolder = { name: string | null; label: string; color: string; total: number; unseen: number };

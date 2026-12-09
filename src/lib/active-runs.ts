/** A task Hada is working on right now, for the sidebar's Running list. */
export interface ActiveRun {
  id: string;
  label: string;
  source: string;
  startedAt: string;
  href: string;
}

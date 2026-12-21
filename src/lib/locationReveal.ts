export interface LocationRevealInput {
  isDbEvent: boolean;
  isHost: boolean;
  reveal: string;
  rsvpStatus: string | null;
  hoursToEvent: number;
  revealHoursBefore?: number | null;
}

/** Display rule only: the page hides the venue, the backend does not keep it secret. */
export function canShowLocation(i: LocationRevealInput): boolean {
  if (!i.isDbEvent || i.isHost || i.reveal === "always") return true;
  if (i.reveal === "on_rsvp") return i.rsvpStatus === "going";
  if (i.reveal === "hours_before") return i.hoursToEvent <= (i.revealHoursBefore || 24);
  return false;
}

export type ShowType = 'MUSIC' | 'SPEECH';

/** The show an episode belongs to, as embedded in episode responses. */
export interface ShowRef {
  id: string;
  alias: string;
  name: string;
  type: ShowType | null;
}

/** One broadcast. Timestamps are epoch milliseconds. */
export interface Episode {
  /**
   * Show id plus planned start. The API's own episode id is missing for broadcasts that
   * are scheduled but not yet saved, so it cannot serve as the key.
   */
  key: string;
  show: ShowRef;
  title: string | null;
  plannedFrom: number;
  plannedTo: number;
  /** The archive recording, or null while the episode is on air or not published yet. */
  audioUrl: string | null;
}

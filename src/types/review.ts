export type ReviewMediaItem =
  | { type: 'image'; url: string }
  | { type: 'video'; url: string; poster_url: string };

export type ReviewMedia = ReviewMediaItem[];

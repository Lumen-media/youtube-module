const VIDEO_ID_REGEX =
  /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/;

const PLAYLIST_ID_REGEX =
  /(?:youtube\.com|youtu\.be)\S*[?&]list=([a-zA-Z0-9_-]{34})/;

export function parseVideoId(input: string): string | null {
  const match = input.match(VIDEO_ID_REGEX);
  return match?.[1] ?? null;
}

export function parsePlaylistId(input: string): string | null {
  const match = input.match(PLAYLIST_ID_REGEX);
  return match?.[1] ?? null;
}

export function makeVideoUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function makePlaylistUrl(playlistId: string): string {
  return `https://www.youtube.com/playlist?list=${playlistId}`;
}
# YouTube Playlist Support in youtube-module

## Overview

The `youtube-module` integrates with Lumen's playlist support so users can play, queue, or save entire YouTube playlists directly from the Commander search interface — with the same keyboard shortcuts used for videos.

## User Experience

Paste a playlist URL into the Commander search field:

- **`https://www.youtube.com/watch?v=X&list=Y`** — shows the video row for `X` (title resolved via oEmbed, no API quota) **and a Playlist card right below it**
- **`https://www.youtube.com/playlist?list=Y`** — shows just the Playlist card

The Playlist card looks like a video result (thumbnail with a "Playlist" badge, title, ID) and supports all the same actions:

| Key | Action |
|-----|--------|
| `Enter` / click | Play full playlist (enqueues all videos; starts from the pasted video when present) |
| `Q` / `Shift+Enter` | Add playlist to queue (end) |
| `N` | Add playlist to queue (next) |
| `L` | Add playlist to library (virtual folder `youtube-playlists/{playlist_id}`) |
| `O` | Open playlist on YouTube |
| `Y` | Copy playlist URL |

## Implementation

### Detection (`src/hooks/useYoutubeSearch.ts`)

`parseVideoId()` and `parsePlaylistId()` run independently, so both IDs can be detected from the same URL. Returns:
- `results`: direct video result (if `v=` present) or text-search results
- `playlistResult`: `{ playlistId, url, videoId?, thumbnailUrl? }` (if `list=` present)
- `directVideoResult`: the pasted video

`YoutubeApi.resolveVideoMetadata()` fetches the video title/author via `https://www.youtube.com/oembed` — zero Google API quota.

### Unified Results List (`src/components/ResultList.tsx`)

`SearchItem = { kind: 'video'; video } | { kind: 'playlist'; playlist }` lets the virtualized list render `ResultRow` for videos and `PlaylistCard` for playlists using a single `selectedIndex`, so arrow keys, mouse hover, and all shortcuts work identically.

### Host Calls (`src/components/YoutubeCommanderApp.tsx`)

- `host.queue.addUrl({ playlistUrl, position })` — enqueue/play playlist
- `host.library.addUrl({ type: 'video', url, playlistUrl })` — create virtual folder in media library
- `host.player.play(makeVideoUrl(videoId))` — start from the pasted video
- `host.ui.notify(...)` — feedback toast (Lumen shows `toast.promise` with expansion progress)

### Key Files

| File | Changes |
|------|---------|
| `src/youtube-url.ts` | `makePlaylistUrl()`, `parsePlaylistId()` |
| `src/youtube-api.ts` | `resolveVideoMetadata()` (oEmbed) |
| `src/hooks/useYoutubeSearch.ts` | Dual detection, `playlistResult`, `SearchItem` |
| `src/components/PlaylistCard.tsx` | Playlist result card |
| `src/components/ResultList.tsx` | Unified virtualized list (videos + playlists) |
| `src/components/YoutubeCommanderApp.tsx` | Unified actions and keyboard shortcuts |
| `src/i18n/en.ts`, `src/i18n/pt-BR.ts` | Playlist card labels and notifications |

## Version

- **youtube-module**: `1.5.0`
- **Requires**: `@lumen-media/module-sdk@0.18.0+` (with `playlistUrl` on `LibraryHostAPI.addUrl`), Lumen with playlist expansion support

## Testing

1. Install the `.lumenpack` in Lumen (Settings → Modules → Install Module)
2. Open Commander (Ctrl+K)
3. Paste `https://www.youtube.com/watch?v=GD9BeVw_1WA&list=PLiPWKYfyuSUyO_MB5sKNSaBfFXJkcelJ7`
4. Verify the video row (with real title) appears **and** the Playlist card appears right below it
5. Navigate with `↓` to the Playlist card; test `Enter`, `Q`, `N`, `L`, `O`, `Y`
6. Paste `https://www.youtube.com/playlist?list=PLiPWKYfyuSUyO_MB5sKNSaBfFXJkcelJ7` — verify only the Playlist card appears

## Notes

- Google API quota is **not used** for playlist expansion (Lumen uses `yt-dlp --flat-playlist -J`)
- Module only sends the playlist URL; Lumen does all expansion into queue / media library
- Batch support (Ctrl+click multi-select) is handled in the module's React components

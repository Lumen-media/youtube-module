# YouTube Playlist Support in youtube-module

## Overview

The `youtube-module` integrates with Lumen's playlist support to allow users to add YouTube playlists to the playback queue directly from the Commander search interface.

## Implementation

### Search Detection

When a YouTube playlist URL is entered in the Commander search:
1. `useYoutubeSearch` detects playlist URLs via regex
2. Returns `playlistId` instead of fetching videos via Google API
3. UI shows "Add playlist to queue" button with playlist title

### Key Files

| File | Changes |
|------|---------|
| `src/youtube-url.ts` | Added `makePlaylistUrl()` and playlist URL regex |
| `src/hooks/useYoutubeSearch.ts` | Returns `playlistId` when playlist URL detected |
| `src/components/YoutubeCommanderApp.tsx` | Shows playlist options, calls `host.queue.addUrl({ playlistUrl })` |
| `src/youtube-api.ts` | Skips Google API playlist fetch when playlist URL detected |

### Flow

```
User pastes playlist URL in Commander
        ↓
useYoutubeSearch detects playlist (returns playlistId)
        ↓
YoutubeCommanderApp shows "Adicionar playlist à fila" button
        ↓
User clicks button → handleAddPlaylistToQueue()
        ↓
host.queue.addUrl({ playlistUrl }) → Lumen expands & inserts
        ↓
Toast promise shows progress → Done → Queue auto-refreshes
```

## Code Reference

### Playlist URL Detection (youtube-url.ts)

```typescript
// Playlist ID regex: 34 chars [a-zA-Z0-9_-]
export const PLAYLIST_ID_REGEX = /(?:youtube\.com|youtu\.be)\S*[?&]list=([a-zA-Z0-9_-]{34})/;

export function extractPlaylistId(url: string): string | null {
  const match = url.match(PLAYLIST_ID_REGEX);
  return match ? match[1] : null;
}

export function makePlaylistUrl(playlistId: string): string {
  return `https://www.youtube.com/playlist?list=${playlistId}`;
}

export function isPlaylistUrl(url: string): boolean {
  return PLAYLIST_ID_REGEX.test(url);
}
```

### Search Hook (useYoutubeSearch.ts)

```typescript
// Returns playlistId when playlist URL detected (no Google API call)
return {
  results,
  isLoading,
  error,
  playlistId,        // NEW: set when input is playlist URL
  // playlistVideos: removed (was fetching via Google API)
};
```

### Commander UI (YoutubeCommanderApp.tsx)

```typescript
const [showPlaylistOptions, setShowPlaylistOptions] = useState(false);

// When playlist detected:
if (playlistId) {
  setShowPlaylistOptions(true);
}

// Button handler:
const handleAddPlaylistToQueue = () => {
  const playlistUrl = makePlaylistUrl(playlistId);
  host.queue.addUrl?.({ playlistUrl, position: 'end' });
  setShowPlaylistOptions(false);
};
```

## i18n Strings

Added to `src/i18n/en.ts` and `src/i18n/pt-BR.ts` (alphabetical order):

```typescript
// en.ts
"youtube.addPlaylistToQueue": "Add playlist to queue",
"youtube.playlistDetected": "Playlist detected",
"youtube.playlistTitle": "Playlist: {title}",

// pt-BR.ts
"youtube.addPlaylistToQueue": "Adicionar playlist à fila",
"youtube.playlistDetected": "Playlist detectada",
"youtube.playlistTitle": "Playlist: {title}",
```

## Version

- **youtube-module**: `1.3.3` (commit `ac2817e`)
- **Requires**: `@lumen-media/module-sdk@0.17.1+`, Lumen `0.5.7+`

## Testing

1. Open Commander (Ctrl+K)
2. Paste playlist URL: `https://www.youtube.com/watch?v=GD9BeVw_1WA&list=PLiPWKYfyuSUyO_MB5sKNSaBfFXJkcelJ7`
3. Verify "Playlist detected" + "Add playlist to queue" button appears
4. Click button → toast shows loading → done → queue populated with 563 videos
5. Verify queue auto-refresh (no manual reload needed)

## Notes

- Google API quota is **not used** for playlist expansion (Lumen uses yt-dlp)
- Module only sends the playlist URL; Lumen does all expansion
- Batch support (Ctrl+click multi-select) handled separately in youtube-module repo
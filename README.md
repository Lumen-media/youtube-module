# YouTube for Lumen

Search YouTube without ever leaving [Lumen](https://github.com/Lumen-media/lumen). Find the video, preview it, and send it to your queue, your library, or straight to the screen — all from the command palette.

<img width="776" height="504" alt="YouTube search in the Commander" src="https://github.com/user-attachments/assets/f7b3ee47-bb12-453b-93db-912af881e3e8" />

## What it does for you

- **Instant search** — Type a query in the Commander and get results fast, no browser needed.
- **Play it your way** — Play now, add to the end of the queue, add as next, or save to the library with a single keystroke.
- **No setup required** — Works out of the box; an optional Google API key unlocks tighter regional and language filtering.
- **Smart fallback** — Automatically switches between the Google API and keyless Invidious sources when quota runs out.
- **Paste-and-go** — Drop a `youtube.com`, `youtu.be`, `shorts`, or `embed` link into the search box to resolve it instantly.
- **Your screen, your language** — Safe search, result counts, region and language preferences all in Settings.

## Quick start

1. Install the module in Lumen (**Settings → Modules → Install Module**) and select the `.lumenpack` from the latest release.
2. Open the command palette (`Ctrl+Shift+P`) and run `YouTube: Search`.
3. Type to search. Select a result, then:

| Key | Action |
|---|---|
| `Enter` | Play now |
| `Q` | Add to queue (end) |
| `N` | Add as next |
| `L` | Add to library |
| `O` | Open on YouTube |
| `Y` | Copy URL |

## Even faster

Type `youtube <query>` or `yt <query>` directly in the command palette to skip the module entirely:

| Prefix | Example |
|---|---|
| `youtube` | `youtube hillsong oceans` |
| `yt` | `yt tudo posso` |

## Power users

- Paste a YouTube URL into the search field to resolve it instantly.
- In **Settings** (gear icon), choose the search source, region, language, safe search, and default action.
- Add a Google API key for precise results and regional filtering — optional, the module works without it.

## Playlist Support

Paste a YouTube playlist URL into the Commander search. When the URL includes a video (`watch?v=...&list=...`), the video appears as a normal result and a **Playlist card** appears right below it — with the same keyboard shortcuts as a video result:

| Key | Action on playlist card |
|---|---|
| `Enter` | Play full playlist (enqueues all videos and starts from the pasted video, when present) |
| `Q` / `Shift+Enter` | Add playlist to queue (end) |
| `N` | Add playlist to queue (next) |
| `L` | Add playlist to library (virtual folder) |
| `O` | Open playlist on YouTube |
| `Y` | Copy playlist URL |

**How it works**: The module sends only the playlist URL (`host.queue.addUrl({ playlistUrl })` or `host.library.addUrl({ playlistUrl })`) → Lumen expands it using `yt-dlp --flat-playlist -J` and adds all videos to the queue or as a virtual folder in the media library (no Google API key or quota required).

**Tested**: Works with playlists of 500+ videos.

---

Made for the [Lumen](https://github.com/Lumen-media/lumen) platform. MIT licensed — see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for technical details.

Powered by [Invidious API](https://docs.invidious.io/api/) — uses public Invidious instances for keyless, unlimited YouTube search.
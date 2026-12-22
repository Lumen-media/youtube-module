import type { NetAPI, NetResponse } from '@lumen-media/module-sdk';
import { PipedApi } from './piped-api.js';
import { YoutubeInternalApi } from './youtube-internal-api.js';
import type {
  SearchError,
  YoutubePreferences,
  YoutubeSearchResponse,
  YoutubeVideoResponse,
  YoutubeVideoResult,
} from './youtube-types.js';
import { makeVideoUrl, parsePlaylistId } from './youtube-url.js';

function parseIsoDuration(iso: string): number {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] ?? '0', 10);
  const minutes = parseInt(match[2] ?? '0', 10);
  const seconds = parseInt(match[3] ?? '0', 10);
  return hours * 3600 + minutes * 60 + seconds;
}

function normalizeResult(
  searchItem: NonNullable<YoutubeSearchResponse['items']>[number],
  details: NonNullable<YoutubeVideoResponse['items']>[number] | undefined
): YoutubeVideoResult {
  const { snippet, id } = searchItem;
  const videoId = id.videoId;
  return {
    videoId,
    url: makeVideoUrl(videoId),
    title: snippet.title,
    channelTitle: snippet.channelTitle,
    channelId: snippet.channelId,
    description: snippet.description,
    thumbnailUrl: snippet.thumbnails.medium?.url ?? snippet.thumbnails.default?.url,
    publishedAt: snippet.publishedAt,
    durationIso: details?.contentDetails?.duration,
    durationSeconds: details?.contentDetails?.duration
      ? parseIsoDuration(details.contentDetails.duration)
      : undefined,
    viewCount: details?.statistics?.viewCount ? Number(details.statistics.viewCount) : undefined,
    liveBroadcastContent: snippet.liveBroadcastContent,
  };
}

export class YoutubeApi {
  #keyOrder: string[];
  #piped: PipedApi;
  #ytInternal: YoutubeInternalApi;
  #source: YoutubePreferences['searchSource'];

  constructor(
    private net: NetAPI,
    private prefs: YoutubePreferences
  ) {
    this.#keyOrder = this.#buildKeyOrder();
    this.#piped = new PipedApi(net);
    this.#ytInternal = new YoutubeInternalApi(
      net,
      prefs.regionCode,
      prefs.relevanceLanguage || prefs.regionCode?.toLowerCase()
    );
    this.#source = prefs.searchSource || 'auto';
  }

  #buildKeyOrder(): string[] {
    const keys: string[] = [];
    const primary = this.prefs.apiKey?.trim();
    if (primary) keys.push(primary);
    const backup = this.prefs.apiKeyBackup?.trim();
    if (backup) keys.push(backup);
    return keys;
  }

  private assertKeys(): string[] {
    if (this.#keyOrder.length === 0) {
      const err: SearchError = { type: 'missing_key' };
      throw err;
    }
    return this.#keyOrder;
  }

  private demoteKey(key: string) {
    const idx = this.#keyOrder.indexOf(key);
    if (idx !== -1) {
      this.#keyOrder.splice(idx, 1);
      this.#keyOrder.push(key);
    }
  }

  private isQuotaError(res: NetResponse<unknown>): boolean {
    if (res.status === 429 || res.status === 403) return true;
    const code = (res.data as { error?: { code?: number } })?.error?.code;
    return code === 429 || code === 403;
  }

  private async requestWithFallback<T>(
    makeRequest: (key: string) => Promise<NetResponse<T>>
  ): Promise<T> {
    const keys = this.assertKeys();
    for (const key of keys) {
      try {
        const res = await makeRequest(key);
        if (this.isQuotaError(res)) {
          this.demoteKey(key);
          continue;
        }
        if (!res.ok) {
          const msg =
            (res.data as { error?: { message?: string } })?.error?.message ??
            `Request failed with status ${res.status}`;
          const err: SearchError = { type: 'api', message: msg };
          throw err;
        }
        return res.data;
      } catch (err: unknown) {
        if (err && typeof err === 'object' && 'type' in err) {
          throw err;
        }
        const status =
          err && typeof err === 'object' && 'status' in err
            ? (err as { status: unknown }).status
            : undefined;
        if (status === 429 || status === 403) {
          this.demoteKey(key);
          continue;
        }
        const msg = err instanceof Error ? err.message : 'Unknown error';
        const searchErr: SearchError = { type: 'api', message: msg };
        throw searchErr;
      }
    }
    const quotaErr: SearchError = {
      type: 'quota_exceeded',
    };
    throw quotaErr;
  }

  private async doSearch(query: string, pageToken: string | undefined, key: string) {
    return this.net.request<YoutubeSearchResponse>({
      method: 'GET',
      url: 'https://www.googleapis.com/youtube/v3/search',
      query: {
        part: 'snippet',
        type: 'video',
        q: query,
        key,
        maxResults: String(this.prefs.maxResults),
        safeSearch: this.prefs.safeSearch,
        ...(this.prefs.regionCode ? { regionCode: this.prefs.regionCode } : {}),
        ...(this.prefs.relevanceLanguage
          ? { relevanceLanguage: this.prefs.relevanceLanguage }
          : {}),
        ...(pageToken ? { pageToken } : {}),
      },
    });
  }

  private async doDetails(videoIds: string[], key: string) {
    return this.net.request<YoutubeVideoResponse>({
      method: 'GET',
      url: 'https://www.googleapis.com/youtube/v3/videos',
      query: {
        part: 'contentDetails,statistics',
        id: videoIds.join(','),
        key,
      },
    });
  }

  async #keylessSearch(query: string, pageToken?: string) {
    try {
      const pipedResult = await this.#piped.search(query);
      return { ...pipedResult, prevPageToken: undefined };
    } catch {
      const result = await this.#ytInternal.search(query, pageToken);
      return { ...result, prevPageToken: undefined };
    }
  }

  /** Resolves a video's title/channel via YouTube oEmbed (no API key or quota). */
  async resolveVideoMetadata(videoId: string): Promise<{ title?: string; author?: string } | null> {
    try {
      const res = await this.net.request<{ title?: string; author_name?: string }>({
        method: 'GET',
        url: `https://www.youtube.com/oembed?url=${encodeURIComponent(makeVideoUrl(videoId))}&format=json`,
      });
      return res.ok ? { title: res.data.title, author: res.data.author_name } : null;
    } catch {
      return null;
    }
  }

  async search(
    query: string,
    pageToken?: string
  ): Promise<{
    results: YoutubeVideoResult[];
    nextPageToken?: string;
    prevPageToken?: string;
  }> {
    // Playlist detection - just return empty results; the URL is sent to host via commander
    const playlistId = parsePlaylistId(query);
    if (playlistId && !pageToken) {
      // Don't fetch videos via Google API - let the host expand the playlist
      return {
        results: [],
        nextPageToken: undefined,
        prevPageToken: undefined,
      };
    }
    // Continue with normal search logic below
    if (this.#source === 'google') {
      return this.#googleSearch(query, pageToken);
    }
    if (this.#source === 'piped') {
      const result = await this.#piped.search(query);
      return { ...result, prevPageToken: undefined };
    }
    if (this.#keyOrder.length > 0) {
      try {
        return await this.#googleSearch(query, pageToken);
      } catch (err: unknown) {
        if (err && typeof err === 'object' && 'type' in err) {
          const e = err as SearchError;
          if (e.type === 'quota_exceeded' || e.type === 'missing_key') {
            return this.#keylessSearch(query, pageToken);
          }
        }
        throw err;
      }
    }
    return this.#keylessSearch(query, pageToken);
  }

  async #googleSearch(
    query: string,
    pageToken?: string
  ): Promise<{
    results: YoutubeVideoResult[];
    nextPageToken?: string;
    prevPageToken?: string;
  }> {
    const searchResponse = await this.requestWithFallback((key) =>
      this.doSearch(query, pageToken, key)
    );
    if (!searchResponse.items?.length) {
      return { results: [] };
    }
    const videoIds = searchResponse.items.map((item) => item.id.videoId).filter(Boolean);
    const detailsMap = new Map<string, NonNullable<YoutubeVideoResponse['items']>[number]>();
    if (videoIds.length > 0) {
      try {
        const detailsResponse = await this.requestWithFallback((key) =>
          this.doDetails(videoIds, key)
        );
        if (detailsResponse.items) {
          for (const item of detailsResponse.items) {
            detailsMap.set(item.id, item);
          }
        }
      } catch {
        // details are optional; proceed without them
      }
    }
    const results = searchResponse.items.map((item) =>
      normalizeResult(item, detailsMap.get(item.id.videoId))
    );
    return {
      results,
      nextPageToken: searchResponse.nextPageToken,
      prevPageToken: searchResponse.prevPageToken,
    };
  }

  /**
   * Recupera todos os vídeos de uma playlist do YouTube usando a API do Google.
   * @param playlistId ID da playlist (ex: PLirAqAtl_h2qXhH3IOLxvc6IPAaR3tu5sG)
   * @returns Array de resultados normalizados (YoutubeVideoResult)
   */
  public async getPlaylistVideos(playlistId: string): Promise<YoutubeVideoResult[]> {
    const playlistResponse = await this.requestWithFallback((key) =>
      this.net.request<{
        items: Array<{
          snippet: {
            title: string;
            description: string;
            publishedAt: string;
            channelId: string;
            channelTitle: string;
            thumbnails: {
              medium?: { url: string };
              default?: { url: string };
            };
            resourceId: { videoId: string };
          };
          contentDetails: { videoId: string };
        }>;
      }>({
        method: 'GET',
        url: 'https://www.googleapis.com/youtube/v3/playlistItems',
        query: {
          part: 'snippet,contentDetails',
          playlistId,
          maxResults: String(this.prefs.maxResults),
          key,
        },
      })
    );
    const items = playlistResponse.items || [];
    const videoIds = items.map((item) => item.contentDetails.videoId).filter(Boolean);
    const detailsMap = new Map<string, NonNullable<YoutubeVideoResponse['items']>[number]>();
    if (videoIds.length > 0) {
      try {
        const detailsResponse = await this.requestWithFallback((key) =>
          this.doDetails(videoIds, key)
        );
        if (detailsResponse.items) {
          for (const item of detailsResponse.items) {
            detailsMap.set(item.id, item);
          }
        }
      } catch {
        // details are optional; proceed without them
      }
    }
    const results: YoutubeVideoResult[] = [];
    for (const item of items) {
      const videoId = item.contentDetails.videoId;
      if (!videoId) continue;
      const { snippet } = item;
      const details = detailsMap.get(videoId);
      const result: YoutubeVideoResult = {
        videoId,
        url: makeVideoUrl(videoId),
        title: snippet.title,
        channelTitle: snippet.channelTitle,
        channelId: snippet.channelId,
        description: snippet.description,
        thumbnailUrl: snippet.thumbnails.medium?.url ?? snippet.thumbnails.default?.url,
        publishedAt: snippet.publishedAt,
        durationIso: details?.contentDetails?.duration,
        durationSeconds: details?.contentDetails?.duration
          ? parseIsoDuration(details.contentDetails.duration)
          : undefined,
        viewCount: details?.statistics?.viewCount
          ? Number(details.statistics.viewCount)
          : undefined,
        liveBroadcastContent: 'none',
      };
      results.push(result);
    }
    return results;
  }
}

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { YoutubeApi } from '../youtube-api.js';
import type { SearchError, YoutubePreferences, YoutubeVideoResult } from '../youtube-types.js';
import { makePlaylistUrl, makeVideoUrl, parsePlaylistId, parseVideoId } from '../youtube-url.js';

/** A playlist "result" rendered right after the videos when a playlist URL is pasted. */
export interface YoutubePlaylistResult {
  playlistId: string;
  url: string;
  /** Video from the `watch?v=...&list=...` URL, used for thumbnail and playback start. */
  videoId?: string;
  thumbnailUrl?: string;
}

export type SearchItem =
  | { kind: 'video'; video: YoutubeVideoResult }
  | { kind: 'playlist'; playlist: YoutubePlaylistResult };

export interface UseYoutubeSearchResult {
  results: YoutubeVideoResult[];
  error: SearchError | null;
  isLoading: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  hasNextPage: boolean;
  /** Playlist info when a playlist URL was detected in the query. */
  playlistResult: YoutubePlaylistResult | null;
  /** The direct video result when a video URL was pasted. */
  directVideoResult: YoutubeVideoResult | null;
}

export function useYoutubeSearch(
  api: YoutubeApi | null,
  query: string,
  apiKey: string,
  searchSource: YoutubePreferences['searchSource'] = 'auto'
): UseYoutubeSearchResult {
  const trimmed = query.trim();
  const urlId = trimmed && parseVideoId(trimmed);
  const playlistId = parsePlaylistId(trimmed);

  const hasVideoId = !!urlId;
  const hasPlaylistId = !!playlistId;

  // Pure URL case (video and/or playlist): no text search is performed
  const isUrlOnlyCase = hasVideoId || hasPlaylistId;

  const queryResult = useInfiniteQuery({
    queryKey: ['youtube-search', trimmed, apiKey, searchSource],
    queryFn: async ({ pageParam }) => {
      return api!.search(trimmed, pageParam);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextPageToken,
    enabled: !!trimmed && !isUrlOnlyCase && !!api,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const oembed = useQuery({
    queryKey: ['youtube-oembed', urlId],
    queryFn: () => api!.resolveVideoMetadata(urlId!),
    enabled: hasVideoId && !!api,
    staleTime: Infinity,
    retry: false,
  });

  const directVideoResult: YoutubeVideoResult | null = useMemo(
    () =>
      hasVideoId
        ? {
            videoId: urlId!,
            url: makeVideoUrl(urlId!),
            title: oembed.data?.title ?? makeVideoUrl(urlId!),
            channelTitle: oembed.data?.author ?? '',
            thumbnailUrl: `https://i.ytimg.com/vi/${urlId!}/mqdefault.jpg`,
          }
        : null,
    [hasVideoId, urlId, oembed.data]
  );

  const playlistResult: YoutubePlaylistResult | null = useMemo(
    () =>
      hasPlaylistId
        ? {
            playlistId: playlistId!,
            url: makePlaylistUrl(playlistId!),
            videoId: urlId || undefined,
            thumbnailUrl: urlId ? `https://i.ytimg.com/vi/${urlId}/mqdefault.jpg` : undefined,
          }
        : null,
    [hasPlaylistId, playlistId, urlId]
  );

  const results = useMemo(() => {
    if (directVideoResult) return [directVideoResult];
    const all = queryResult.data?.pages.flatMap((p) => p.results) ?? [];
    const seen = new Set<string>();
    return all.filter((r) => {
      if (seen.has(r.videoId)) return false;
      seen.add(r.videoId);
      return true;
    });
  }, [directVideoResult, queryResult.data?.pages]);

  return {
    results,
    error: (queryResult.error as unknown as SearchError) ?? null,
    isLoading: queryResult.isLoading,
    isFetching: queryResult.isFetching,
    isFetchingNextPage: queryResult.isFetchingNextPage,
    fetchNextPage: queryResult.fetchNextPage,
    hasNextPage: !!queryResult.hasNextPage,
    playlistResult,
    directVideoResult,
  };
}

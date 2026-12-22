import type {
  CommanderAppProps,
  CommanderSearchTrailingComponent,
  LumenHost,
} from '@lumen-media/module-sdk';
import { Button, Empty } from '@lumen-media/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  BarChart3,
  Globe,
  Inbox,
  Key,
  Loader,
  Settings2,
  TriangleAlert,
  WifiOff,
} from 'lucide-react';
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useDebounceValue, useEventListener } from 'usehooks-ts';
import type { PreferencesStore } from '../data/preferences.js';
import {
  type SearchItem,
  useYoutubeSearch,
  type YoutubePlaylistResult,
} from '../hooks/useYoutubeSearch.js';
import { t } from '../i18n.js';
import { YoutubeApi } from '../youtube-api.js';
import type { SearchError, YoutubePreferences } from '../youtube-types.js';
import { makeVideoUrl } from '../youtube-url.js';
import { ResultList } from './ResultList.js';
import { SettingsView } from './SettingsView.js';
import { YoutubeLogoIcon } from './YoutubeLogoIcon.js';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 5 * 60 * 1000, gcTime: 30 * 60 * 1000, retry: 1 },
  },
});
let lastSearchQuery = '';
let notifyKey = '';
let notifyTimer: ReturnType<typeof setTimeout> | undefined;

type CommanderBackHandler = () => boolean | undefined | Promise<boolean | undefined>;
type CommanderBackHandlerSetter = Dispatch<SetStateAction<CommanderBackHandler | undefined>>;

interface YoutubeCommanderAppProps {
  host: LumenHost;
  prefsStore: PreferencesStore;
  commanderQuery?: string;
  onBack?: CommanderAppProps['onBack'];
  setBackHandler?: CommanderBackHandlerSetter;
  setSearchTrailing?: CommanderAppProps['setSearchTrailing'];
  setQuery?: CommanderAppProps['setQuery'];
}

type ViewState = 'search' | 'settings';

export function YoutubeCommanderApp({
  host,
  prefsStore,
  commanderQuery,
  onBack,
  setBackHandler,
  setSearchTrailing,
  setQuery,
}: YoutubeCommanderAppProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <YoutubeCommanderInner
        host={host}
        prefsStore={prefsStore}
        commanderQuery={commanderQuery}
        onBack={onBack}
        setBackHandler={setBackHandler}
        setSearchTrailing={setSearchTrailing}
        setQuery={setQuery}
      />
    </QueryClientProvider>
  );
}

function YoutubeCommanderInner({
  host,
  prefsStore,
  commanderQuery,
  onBack,
  setBackHandler,
  setSearchTrailing,
  setQuery,
}: YoutubeCommanderAppProps) {
  const [view, setView] = useState<ViewState>('search');
  const query = commanderQuery ?? '';
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedIndexRef = useRef(selectedIndex);
  const handleSelectIndex = useCallback((index: number) => {
    selectedIndexRef.current = index;
    setSelectedIndex(index);
  }, []);
  const notify = useCallback(
    (message: string, opts?: Record<string, unknown>) => {
      const key = opts?.id ? String(opts.id) : message;
      if (key === notifyKey) return;
      notifyKey = key;
      clearTimeout(notifyTimer);
      notifyTimer = setTimeout(() => {
        if (notifyKey === key) notifyKey = '';
      }, 3000);
      host.ui.notify({ message, ...opts });
    },
    [host]
  );

  const [prefs, setPrefs] = useState<YoutubePreferences>(prefsStore.get());
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const scrollRef = useRef<HTMLDivElement>(null);
  const shouldScrollRef = useRef(false);

  const api = useMemo(() => new YoutubeApi(host.net, prefs), [host.net, prefs]);
  const [debouncedQuery] = useDebounceValue(query, 400);

  const isFirstMount = useRef(true);
  useEffect(() => {
    if (!isFirstMount.current) return;
    isFirstMount.current = false;
    if (!commanderQuery && lastSearchQuery && setQuery) {
      setQuery(lastSearchQuery);
    }
  }, [commanderQuery, setQuery]);

  useEffect(() => {
    if (debouncedQuery) lastSearchQuery = debouncedQuery;
  }, [debouncedQuery]);

  useEventListener('online', () => setIsOffline(false));
  useEventListener('offline', () => setIsOffline(true));

  const searchResult = useYoutubeSearch(api, debouncedQuery, prefs.apiKey, prefs.searchSource);

  // Videos first, then the playlist card right below (when a playlist URL is pasted)
  const items: SearchItem[] = useMemo(() => {
    const list: SearchItem[] = searchResult.results.map((video) => ({ kind: 'video', video }));
    if (searchResult.playlistResult) {
      list.push({ kind: 'playlist', playlist: searchResult.playlistResult });
    }
    return list;
  }, [searchResult.results, searchResult.playlistResult]);

  const handleBack = useCallback(() => {
    if (view === 'settings') {
      setView('search');
      return;
    }

    onBack?.();
  }, [onBack, view]);

  useEffect(() => {
    if (!setBackHandler) return;

    setBackHandler(() => () => {
      if (view === 'settings') {
        setView('search');
        return true;
      }

      return undefined;
    });

    return () => setBackHandler(undefined);
  }, [setBackHandler, view]);

  useEffect(() => {
    if (isOffline || debouncedQuery.trim() === '') return;
    handleSelectIndex(0);
  }, [debouncedQuery, isOffline, handleSelectIndex]);

  useEffect(() => {
    if (!setSearchTrailing) return;
    if (view === 'settings') {
      setSearchTrailing(undefined);
      return;
    }

    const SettingsAction: CommanderSearchTrailingComponent = () => (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setView('settings')}
        className="h-10 w-10 p-0"
        aria-label={t('settings')}
      >
        <Settings2 size={16} aria-hidden="true" />
      </Button>
    );

    setSearchTrailing(() => SettingsAction);
    return () => setSearchTrailing(undefined);
  }, [setSearchTrailing, view]);

  // ── Playlist actions ────────────────────────────────────────────────
  const handlePlayPlaylist = useCallback(
    (playlist: YoutubePlaylistResult) => {
      // When the URL contains a video (watch?v=X&list=Y), start from that video
      if (playlist.videoId) {
        host.player.play(makeVideoUrl(playlist.videoId));
      }
      void Promise.resolve(host.queue.addUrl?.({ playlistUrl: playlist.url, position: 'end' }))
        .then(() => notify(t('playingPlaylist'), { id: `playlist-play:${playlist.playlistId}` }))
        .catch(() =>
          notify(t('playlistFailed'), {
            level: 'error',
            id: `playlist-error:${playlist.playlistId}`,
          })
        );
    },
    [host, notify]
  );

  const handleAddPlaylistToQueue = useCallback(
    (playlist: YoutubePlaylistResult, position: 'end' | 'next' = 'end') => {
      void Promise.resolve(host.queue.addUrl?.({ playlistUrl: playlist.url, position }))
        .then(() =>
          notify(t('addedPlaylistToQueue'), {
            id: `playlist-queue:${position}:${playlist.playlistId}`,
          })
        )
        .catch(() =>
          notify(t('playlistFailed'), {
            level: 'error',
            id: `playlist-error:${playlist.playlistId}`,
          })
        );
    },
    [host, notify]
  );

  const handleAddPlaylistToLibrary = useCallback(
    (playlist: YoutubePlaylistResult) => {
      void Promise.resolve(
        host.library.addUrl?.({
          type: 'video',
          url: playlist.url,
          playlistUrl: playlist.url,
        } as Parameters<NonNullable<LumenHost['library']['addUrl']>>[0])
      )
        .then(() =>
          notify(t('addedPlaylistToLibrary'), { id: `playlist-library:${playlist.playlistId}` })
        )
        .catch(() =>
          notify(t('playlistFailed'), {
            level: 'error',
            id: `playlist-error:${playlist.playlistId}`,
          })
        );
    },
    [host, notify]
  );

  // ── Unified item actions ────────────────────────────────────────────
  const handleAddToQueue = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      if (item.kind === 'playlist') {
        handleAddPlaylistToQueue(item.playlist, 'end');
        return;
      }
      const video = item.video;
      host.queue.addUrl?.({ url: video.url, position: 'end', duration: video.durationSeconds });
      notify(t('addedToQueue', { title: video.title }), { id: `queue:${video.videoId}` });
    },
    [items, host, notify, handleAddPlaylistToQueue]
  );

  const handlePrimaryAction = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      if (item.kind === 'playlist') {
        handlePlayPlaylist(item.playlist);
      } else if (prefs.defaultAction === 'addToQueue') {
        handleAddToQueue(index);
      } else {
        host.player.play(item.video.url);
      }
    },
    [items, prefs.defaultAction, host, handlePlayPlaylist, handleAddToQueue]
  );

  const handleAddNext = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      if (item.kind === 'playlist') {
        handleAddPlaylistToQueue(item.playlist, 'next');
        return;
      }
      const video = item.video;
      host.queue.addUrl?.({ url: video.url, position: 'next', duration: video.durationSeconds });
      notify(t('addedNext', { title: video.title }), { id: `next:${video.videoId}` });
    },
    [items, host, notify, handleAddPlaylistToQueue]
  );

  const handleAddToLibrary = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      if (item.kind === 'playlist') {
        handleAddPlaylistToLibrary(item.playlist);
        return;
      }
      const video = item.video;
      host.library.addUrl?.({ type: 'video', url: video.url, duration: video.durationSeconds });
      notify(t('addedToLibrary', { title: video.title }), { id: `library:${video.videoId}` });
    },
    [items, host, notify, handleAddPlaylistToLibrary]
  );

  const handleOpenExternal = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      window.open(item.kind === 'playlist' ? item.playlist.url : item.video.url, '_blank');
    },
    [items]
  );

  const handleCopyUrl = useCallback(
    async (index: number) => {
      const item = items[index];
      if (!item) return;
      const url = item.kind === 'playlist' ? item.playlist.url : item.video.url;
      try {
        await navigator.clipboard.writeText(url);
        notify(t('copiedUrl'), { id: 'copy-url' });
      } catch {
        notify(t('copyFailed'), { level: 'error', id: 'copy-failed' });
      }
    },
    [items, notify]
  );

  const handleCtrlEnter = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      if (item.kind === 'playlist') {
        if (prefs.defaultAction === 'addToQueue') {
          handlePlayPlaylist(item.playlist);
        } else {
          handleAddPlaylistToLibrary(item.playlist);
        }
        return;
      }
      if (prefs.defaultAction === 'addToQueue') {
        host.player.play(item.video.url);
      } else {
        handleAddToLibrary(index);
      }
    },
    [
      items,
      prefs.defaultAction,
      handlePlayPlaylist,
      handleAddPlaylistToLibrary,
      host,
      handleAddToLibrary,
    ]
  );

  const handleKeyDownRef = useRef<(e: KeyboardEvent) => void>(() => {});
  handleKeyDownRef.current = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        (document.activeElement as HTMLElement).blur();
        e.stopPropagation();
        return;
      }
      if (view === 'settings') {
        e.stopPropagation();
        handleBack();
        return;
      }
      return;
    }

    if (items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      shouldScrollRef.current = true;
      handleSelectIndex(Math.min(selectedIndexRef.current + 1, items.length - 1));
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      shouldScrollRef.current = true;
      handleSelectIndex(Math.max(selectedIndexRef.current - 1, 0));
      return;
    }

    const isInputFocused =
      document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA';

    const index = selectedIndexRef.current;
    if (!items[index]) return;

    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) {
        handleAddToQueue(index);
      } else if (e.ctrlKey || e.metaKey) {
        handleCtrlEnter(index);
      } else {
        handlePrimaryAction(index);
      }
      return;
    }

    if (isInputFocused) return;

    if (e.key === 'q' || e.key === 'Q') {
      e.preventDefault();
      e.stopPropagation();
      handleAddToQueue(index);
      return;
    }

    if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      e.stopPropagation();
      handleAddNext(index);
      return;
    }

    if (e.key === 'l' || e.key === 'L') {
      e.preventDefault();
      e.stopPropagation();
      handleAddToLibrary(index);
      return;
    }

    if (e.key === 'o' || e.key === 'O') {
      e.preventDefault();
      e.stopPropagation();
      handleOpenExternal(index);
      return;
    }

    if (e.key === 'y' || e.key === 'Y') {
      e.preventDefault();
      e.stopPropagation();
      handleCopyUrl(index);
      return;
    }
  };

  useEventListener('keydown', (e: KeyboardEvent) => handleKeyDownRef.current(e), undefined, {
    capture: true,
  });

  const handleSavePrefs = async (newPrefs: YoutubePreferences) => {
    const saved = await prefsStore.save(newPrefs);
    setPrefs(saved);
  };

  const hasKey = prefsStore.hasApiKey();
  const needsExplicitKey = prefs.searchSource === 'google' && !hasKey;
  const showEmptyState =
    !searchResult.isLoading && !searchResult.error && items.length === 0 && !debouncedQuery.trim();

  if (view === 'settings') {
    return (
      <div className="flex flex-col h-full">
        <SettingsView prefs={prefs} onSave={handleSavePrefs} onClose={handleBack} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-1 min-h-0 overflow-hidden">
        {isOffline && (
          <div className="p-4">
            <Empty>
              <Empty.EmptyMedia>
                <WifiOff size={24} aria-hidden="true" />
              </Empty.EmptyMedia>
              <Empty.EmptyHeader>
                <Empty.EmptyTitle>{t('offlineTitle')}</Empty.EmptyTitle>
                <Empty.EmptyDescription>{t('offlineDescription')}</Empty.EmptyDescription>
              </Empty.EmptyHeader>
            </Empty>
          </div>
        )}

        {!isOffline && searchResult.isLoading && (
          <div className="flex h-full min-h-[260px] items-center justify-center p-6">
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <Loader size={24} className="animate-spin" aria-hidden="true" />
              <span className="text-sm">{t('searching')}</span>
            </div>
          </div>
        )}

        {!isOffline && searchResult.error && !searchResult.isLoading && (
          <div className="p-4">
            <ErrorState error={searchResult.error} onOpenSettings={() => setView('settings')} />
          </div>
        )}

        {!isOffline && !searchResult.isLoading && !searchResult.error && items.length > 0 && (
          <div
            ref={scrollRef}
            className="h-full max-h-96 overflow-y-auto youtube-results-scrollbar"
          >
            <ResultList
              items={items}
              selectedIndex={selectedIndex}
              onSelectIndex={handleSelectIndex}
              scrollRef={scrollRef}
              shouldScrollRef={shouldScrollRef}
              onPrimaryAction={handlePrimaryAction}
              onAddToQueue={handleAddToQueue}
              onAddNext={handleAddNext}
              onAddToLibrary={handleAddToLibrary}
              onCtrlEnter={handleCtrlEnter}
              onOpenExternal={handleOpenExternal}
              onCopyUrl={handleCopyUrl}
            />

            {searchResult.isFetchingNextPage && (
              <div className="flex justify-center py-3">
                <Loader size={20} className="animate-spin text-muted-foreground" />
              </div>
            )}

            {searchResult.hasNextPage && (
              <div className="py-3 text-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => searchResult.fetchNextPage()}
                  disabled={searchResult.isFetchingNextPage}
                >
                  {t('loadMore')}
                </Button>
              </div>
            )}
          </div>
        )}

        {showEmptyState && needsExplicitKey && (
          <div className="flex h-full min-h-[260px] items-center justify-center p-6">
            <Empty className="gap-2">
              <Empty.EmptyMedia className="mb-0">
                <YoutubeLogoIcon size={28} />
              </Empty.EmptyMedia>
              <Empty.EmptyHeader>
                <Empty.EmptyTitle>{t('noKeyTitle')}</Empty.EmptyTitle>
                <Empty.EmptyDescription>{t('noKeyDescription')}</Empty.EmptyDescription>
              </Empty.EmptyHeader>
              <Empty.EmptyContent>
                <Button onClick={() => setView('settings')}>{t('configureKey')}</Button>
              </Empty.EmptyContent>
            </Empty>
          </div>
        )}

        {showEmptyState && !needsExplicitKey && debouncedQuery.trim() === '' && (
          <div className="flex h-full min-h-[260px] items-center justify-center p-6">
            <Empty className="gap-2">
              <Empty.EmptyMedia className="mb-0">
                <YoutubeLogoIcon size={28} />
              </Empty.EmptyMedia>
              <Empty.EmptyHeader>
                <Empty.EmptyTitle>{t('searchReady')}</Empty.EmptyTitle>
                <Empty.EmptyDescription>{t('searchReadyDescription')}</Empty.EmptyDescription>
              </Empty.EmptyHeader>
            </Empty>
          </div>
        )}

        {!isOffline &&
          !searchResult.isLoading &&
          !searchResult.error &&
          !needsExplicitKey &&
          debouncedQuery.trim() &&
          items.length === 0 && (
            <div className="p-4">
              <Empty>
                <Empty.EmptyMedia>
                  <Inbox size={24} aria-hidden="true" />
                </Empty.EmptyMedia>
                <Empty.EmptyHeader>
                  <Empty.EmptyTitle>{t('noResults')}</Empty.EmptyTitle>
                  <Empty.EmptyDescription>{t('noResultsDescription')}</Empty.EmptyDescription>
                </Empty.EmptyHeader>
              </Empty>
            </div>
          )}
      </div>
    </div>
  );
}

function ErrorState({ error, onOpenSettings }: { error: SearchError; onOpenSettings: () => void }) {
  switch (error.type) {
    case 'missing_key':
      return (
        <Empty>
          <Empty.EmptyMedia>
            <Key size={24} aria-hidden="true" />
          </Empty.EmptyMedia>
          <Empty.EmptyHeader>
            <Empty.EmptyTitle>{t('noKeyTitle')}</Empty.EmptyTitle>
            <Empty.EmptyDescription>{t('noKeyDescription')}</Empty.EmptyDescription>
          </Empty.EmptyHeader>
          <Empty.EmptyContent>
            <Button onClick={onOpenSettings}>{t('configureKey')}</Button>
          </Empty.EmptyContent>
        </Empty>
      );

    case 'invalid_key':
      return (
        <Empty>
          <Empty.EmptyMedia>
            <Key size={24} aria-hidden="true" />
          </Empty.EmptyMedia>
          <Empty.EmptyHeader>
            <Empty.EmptyTitle>{t('invalidKeyTitle')}</Empty.EmptyTitle>
            <Empty.EmptyDescription>{t('invalidKeyDescription')}</Empty.EmptyDescription>
          </Empty.EmptyHeader>
          <Empty.EmptyContent>
            <Button onClick={onOpenSettings}>{t('editKey')}</Button>
          </Empty.EmptyContent>
        </Empty>
      );

    case 'quota_exceeded':
      return (
        <Empty>
          <Empty.EmptyMedia>
            <BarChart3 size={24} aria-hidden="true" />
          </Empty.EmptyMedia>
          <Empty.EmptyHeader>
            <Empty.EmptyTitle>{t('quotaTitle')}</Empty.EmptyTitle>
            <Empty.EmptyDescription>{t('quotaDescription')}</Empty.EmptyDescription>
          </Empty.EmptyHeader>
        </Empty>
      );

    case 'network':
      return (
        <Empty>
          <Empty.EmptyMedia>
            <Globe size={24} aria-hidden="true" />
          </Empty.EmptyMedia>
          <Empty.EmptyHeader>
            <Empty.EmptyTitle>{t('networkTitle')}</Empty.EmptyTitle>
            <Empty.EmptyDescription>{error.message}</Empty.EmptyDescription>
          </Empty.EmptyHeader>
          <Empty.EmptyContent>
            <Button onClick={() => window.location.reload()}>{t('retry')}</Button>
          </Empty.EmptyContent>
        </Empty>
      );

    case 'api':
      return (
        <Empty>
          <Empty.EmptyMedia>
            <TriangleAlert size={24} aria-hidden="true" />
          </Empty.EmptyMedia>
          <Empty.EmptyHeader>
            <Empty.EmptyTitle>{t('apiErrorTitle')}</Empty.EmptyTitle>
            <Empty.EmptyDescription>{error.message}</Empty.EmptyDescription>
          </Empty.EmptyHeader>
        </Empty>
      );
  }
}

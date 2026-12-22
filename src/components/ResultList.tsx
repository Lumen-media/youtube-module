import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect } from 'react';
import type { SearchItem } from '../hooks/useYoutubeSearch.js';
import { PlaylistCard } from './PlaylistCard.js';
import { ResultRow } from './ResultRow.js';

interface ResultListProps {
  items: SearchItem[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  shouldScrollRef: React.RefObject<boolean | null>;
  onPrimaryAction: (index: number) => void;
  onAddToQueue: (index: number) => void;
  onAddNext: (index: number) => void;
  onAddToLibrary: (index: number) => void;
  onCtrlEnter: (index: number) => void;
  onOpenExternal: (index: number) => void;
  onCopyUrl: (index: number) => void;
}

export function ResultList({
  items,
  selectedIndex,
  onSelectIndex,
  scrollRef,
  shouldScrollRef,
  onPrimaryAction,
  onAddToQueue,
  onAddNext,
  onAddToLibrary,
  onCtrlEnter,
  onOpenExternal,
  onCopyUrl,
}: ResultListProps) {
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 110,
    overscan: 6,
    measureElement: (el) => el.getBoundingClientRect().height,
    getItemKey: (index) => {
      const item = items[index];
      return item?.kind === 'video'
        ? `video:${item.video.videoId}`
        : `playlist:${item?.kind === 'playlist' ? item.playlist.playlistId : index}`;
    },
  });

  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer]);

  useEffect(() => {
    if (shouldScrollRef?.current) {
      virtualizer.scrollToIndex(selectedIndex, { align: 'auto' });
      shouldScrollRef.current = false;
    }
  }, [selectedIndex, virtualizer, shouldScrollRef]);

  if (items.length === 0) return null;

  return (
    <div
      style={{
        height: `${virtualizer.getTotalSize()}px`,
        position: 'relative',
      }}
    >
      {virtualizer.getVirtualItems().map((virtualItem) => {
        const item = items[virtualItem.index];
        const wrapperStyle: React.CSSProperties = {
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          transform: `translateY(${virtualItem.start}px)`,
        };
        const isSelected = virtualItem.index === selectedIndex;

        if (item?.kind === 'playlist') {
          return (
            <div
              key={virtualItem.key}
              ref={virtualizer.measureElement}
              data-index={virtualItem.index}
              style={wrapperStyle}
            >
              <PlaylistCard
                playlist={item.playlist}
                selected={isSelected}
                onSelect={() => onSelectIndex(virtualItem.index)}
                onPrimaryAction={() => onPrimaryAction(virtualItem.index)}
              />
            </div>
          );
        }

        if (item?.kind === 'video') {
          const index = virtualItem.index;
          return (
            <div
              key={virtualItem.key}
              ref={virtualizer.measureElement}
              data-index={index}
              style={wrapperStyle}
            >
              <ResultRow
                video={item.video}
                selected={isSelected}
                onSelect={() => onSelectIndex(index)}
                onPrimaryAction={() => onPrimaryAction(index)}
                onAddToQueue={() => onAddToQueue(index)}
                onAddNext={() => onAddNext(index)}
                onAddToLibrary={() => onAddToLibrary(index)}
                onCtrlEnter={() => onCtrlEnter(index)}
                onOpenExternal={() => onOpenExternal(index)}
                onCopyUrl={() => onCopyUrl(index)}
                index={index}
              />
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

import { Kbd } from '@lumen-media/ui';
import { ListVideo } from 'lucide-react';
import type { YoutubePlaylistResult } from '../hooks/useYoutubeSearch.js';
import { t } from '../i18n.js';

interface PlaylistCardProps {
  playlist: YoutubePlaylistResult;
  selected: boolean;
  onSelect: () => void;
  onPrimaryAction: () => void;
}

const selectedClasses = 'bg-accent outline-2 outline-offset-[-2px] outline-[var(--ring)]';
const baseClasses =
  'flex gap-3 px-3 py-2 cursor-pointer rounded-md transition-[background] duration-100 select-none outline-none';

export function PlaylistCard({ playlist, selected, onSelect, onPrimaryAction }: PlaylistCardProps) {
  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      className={`${baseClasses} ${selected ? selectedClasses : ''}`}
      onClick={onPrimaryAction}
      onMouseEnter={onSelect}
      onDoubleClick={onPrimaryAction}
    >
      <div className="relative shrink-0">
        {playlist.thumbnailUrl ? (
          <img
            src={playlist.thumbnailUrl}
            alt={playlist.playlistId}
            className="w-40 aspect-video rounded object-cover shrink-0 bg-muted"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-40 aspect-video rounded shrink-0 bg-muted flex items-center justify-center text-muted-foreground">
            <ListVideo size={24} aria-hidden="true" />
          </div>
        )}
        <div className="absolute inset-0 rounded bg-black/40 flex items-center justify-center">
          <span className="bg-black/80 text-white text-xs font-bold px-2 py-0.5 rounded uppercase tracking-wide flex items-center gap-1">
            <ListVideo size={12} aria-hidden="true" />
            {t('playlistBadge')}
          </span>
        </div>
      </div>

      <div className="flex-1 min-w-0 flex flex-col gap-0.5 justify-center">
        <div className="font-semibold text-sm leading-tight line-clamp-1 text-ellipsis text-foreground">
          {t('playlistResultTitle')}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">{playlist.playlistId}</div>
        {selected && (
          <div className="text-xs text-muted-foreground flex gap-1.5 mt-1 flex-wrap">
            <span>
              <Kbd>↵</Kbd> {t('playPlaylistAction')}
            </span>
            <span>
              <Kbd>Q</Kbd> {t('queueAction')}
            </span>
            <span>
              <Kbd>N</Kbd> {t('nextAction')}
            </span>
            <span>
              <Kbd>L</Kbd> {t('libraryAction')}
            </span>
            <span>
              <Kbd>O</Kbd> {t('openAction')}
            </span>
            <span>
              <Kbd>Y</Kbd> {t('copyAction')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

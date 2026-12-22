const en: Record<string, string> = {
  commandTitle: 'Search YouTube',
  commandSubtitle: 'Search and play YouTube videos',
  searchPlaceholder: 'Search YouTube or paste a URL...',
  clearSearch: 'Clear search',
  searchFor: 'Search for',
  pressEnter: 'Press Enter to search',

  playAction: 'Play',
  queueAction: 'Queue',
  nextAction: 'Next',
  libraryAction: 'Library',
  openAction: 'Open',
  copyAction: 'Copy URL',

  playingVideo: 'Playing {{title}}',
  addedToQueue: 'Added to queue: {{title}}',
  addedNext: 'Playing next: {{title}}',
  addedToLibrary: 'Added to library: {{title}}',
  copiedUrl: 'URL copied to clipboard',
  copyFailed: 'Failed to copy URL',

  searching: 'Searching...',

  noKeyTitle: 'API Key Required',
  noKeyDescription: 'Configure your YouTube Data API key to start searching.',
  configureKey: 'Configure API Key',
  editKey: 'Edit API Key',

  invalidKeyTitle: 'Invalid API Key',
  invalidKeyDescription: 'The configured API key is invalid or has been revoked.',

  quotaTitle: 'Quota Exceeded',
  quotaDescription: 'The API quota for this key has been reached. Try again later.',

  networkTitle: 'Network Error',
  apiErrorTitle: 'API Error',

  retry: 'Retry',
  loadMore: 'Load more',

  offlineTitle: 'No Connection',
  offlineDescription: 'An internet connection is required to search YouTube.',

  settingsTitle: 'YouTube Module Settings',
  settings: 'Settings',

  apiKeyLabel: 'YouTube Data API Key',
  apiKeyPlaceholder: 'Paste your API key',
  apiKeyHint: 'Pasting a video URL uses zero quota — only text searches consume it (~100/day).',
  apiKeyBackupLabel: 'Backup API Key (optional)',
  apiKeyBackupPlaceholder: 'Paste a backup API key',
  apiKeyBackupHint:
    'If the primary key hits its quota, the backup key is used automatically. Use a key from a different Google Cloud project for maximum redundancy.',
  addBackupKey: 'Add backup API key',
  show: 'Show',
  hide: 'Hide',
  remove: 'Remove',

  regionLabel: 'Region Code',
  languageLabel: 'Language',
  safeSearchLabel: 'Safe Search',
  maxResultsLabel: 'Max Results',
  defaultActionLabel: 'Default Action',

  safeNone: 'None',
  safeModerate: 'Moderate',
  safeStrict: 'Strict',

  actionAddToQueue: 'Add to Queue',
  actionPlayNow: 'Play Now',

  getKey: 'Get one at Google Cloud Console',
  save: 'Save',
  saving: 'Saving...',
  cancel: 'Cancel',

  noResults: 'No results found',
  noResultsDescription: 'Try a different search term.',
  searchReady: 'Search YouTube',
  searchReadyDescription: 'Type a query above to search for videos.',
  today: 'Today',
  daysAgo: '{{count}}d ago',
  monthsAgo: '{{count}}mo ago',
  yearsAgo: '{{count}}y ago',

  addedPlaylistToQueue: 'Playlist added to queue',
  addedPlaylistToLibrary: 'Playlist added to library',
  playingPlaylist: 'Playing playlist',
  playlistFailed: 'Failed to add playlist',
  playPlaylistAction: 'Play playlist',
  playlistBadge: 'Playlist',
  playlistResultTitle: 'YouTube Playlist',

  views: '{{count}} views',

  sourceLabel: 'Search Source',
  sourceAuto: 'Automatic (Google + Piped + YouTube)',
  sourceGoogle: 'Google API only',
  sourcePiped: 'Piped only',
  sourceAutoDesc:
    'Uses the Google API if a key is set; without a key, tries the Piped instances (fastest to slowest) and then the YouTube page.',
  sourceGoogleDesc: 'Uses the Google YouTube API only. Requires a valid API key.',
  sourcePipedDesc:
    'Uses the Piped APIs (api.piped.private.coffee and pipedapi.ducks.party), fastest to slowest. No API key needed.',
  liveBadge: 'LIVE',
  upcomingBadge: 'UPCOMING',
};

export default en;

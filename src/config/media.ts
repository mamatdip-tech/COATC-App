export const MEDIA_LIMITS = {
  maxVideoSizeMB: 20,
  maxVideoSizeBytes: 20 * 1024 * 1024, // 20 MB per video (legacy MP4 guard)
  maxThumbnailSizeMB: 2,
  maxThumbnailSizeBytes: 2 * 1024 * 1024, // 2 MB per thumbnail
  firestoreWriteChunkSize: 25, // Chunk size for Firestore writes (well below 500-op batch cap)
  allowedVideoMimeTypes: ['video/mp4'] as const,
  allowedVideoExtensions: ['.mp4'] as const,
  allowedImageMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,
  maxTitleLength: 120,
  maxDescriptionLength: 1000,
  maxUrlLength: 2000,
} as const;

export const DEFAULT_VIDEO_THUMBNAIL =
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=640&q=75';

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'External link';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isValidHttpsUrl(value: string, maxLength = MEDIA_LIMITS.maxUrlLength): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Bare 11-char YouTube video ID (backward compatibility)
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  // Allow pasting bare youtube.com/... or youtu.be/... links without protocol
  const candidate = /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(
    trimmed
  )
    ? `https://${trimmed}`
    : trimmed;

  try {
    const url = new URL(candidate);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return null;
    }
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts[0] === 'watch' || parts.length === 0) {
        const vParam = url.searchParams.get('v');
        return vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam) ? vParam : null;
      }
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
      return null;
    }
  } catch {
    return null;
  }

  return null;
}

export function getCanonicalYouTubeUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(
  videoId: string,
  options?: { autoplay?: boolean; origin?: string }
): string {
  const params = new URLSearchParams({
    rel: '0',
    playsinline: '1',
    controls: '1',
    modestbranding: '1',
  });
  if (options?.autoplay) {
    params.set('autoplay', '1');
  }
  if (options?.origin) {
    params.set('origin', options.origin);
  }
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

export interface ParsedBulkYouTubeItem {
  lineNumber: number;
  rawLine: string;
  url: string;
  youtubeVideoId: string;
  customTitle: string;
}

export interface ParsedBulkYouTubeResult {
  valid: ParsedBulkYouTubeItem[];
  invalid: { lineNumber: number; rawLine: string; reason: string }[];
  duplicates: { lineNumber: number; rawLine: string; youtubeVideoId: string }[];
}

/**
 * Parses an arbitrarily large block of pasted YouTube links.
 * Supports one link per line, `URL | Custom Title` format, or multiple
 * whitespace/comma-separated links on the same line.
 */
export function parseBulkYouTubeInput(rawText: string): ParsedBulkYouTubeResult {
  const valid: ParsedBulkYouTubeItem[] = [];
  const invalid: { lineNumber: number; rawLine: string; reason: string }[] = [];
  const duplicates: { lineNumber: number; rawLine: string; youtubeVideoId: string }[] = [];
  const seenIds = new Set<string>();

  const lines = rawText.split(/\r?\n/);
  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    // Support `URL | Optional Title` or `URL\tOptional Title`
    if (trimmed.includes('|') || trimmed.includes('\t')) {
      const sep = trimmed.includes('|') ? '|' : '\t';
      const [urlPart, ...titleParts] = trimmed.split(sep);
      const urlCandidate = (urlPart || '').trim();
      const customTitle = titleParts.join(sep).trim().slice(0, MEDIA_LIMITS.maxTitleLength);
      const ytId = parseYouTubeVideoId(urlCandidate);
      if (!ytId) {
        invalid.push({
          lineNumber,
          rawLine: trimmed,
          reason: 'Invalid YouTube URL. Use youtube.com/watch, youtu.be, or YouTube Shorts.',
        });
        return;
      }
      if (seenIds.has(ytId)) {
        duplicates.push({ lineNumber, rawLine: trimmed, youtubeVideoId: ytId });
        return;
      }
      seenIds.add(ytId);
      valid.push({
        lineNumber,
        rawLine: trimmed,
        url: getCanonicalYouTubeUrl(ytId),
        youtubeVideoId: ytId,
        customTitle,
      });
      return;
    }

    // Otherwise split by whitespace or commas so users can paste lists cleanly
    const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
    tokens.forEach((token) => {
      const ytId = parseYouTubeVideoId(token);
      if (!ytId) {
        invalid.push({
          lineNumber,
          rawLine: token,
          reason: 'Invalid YouTube URL or ID.',
        });
        return;
      }
      if (seenIds.has(ytId)) {
        duplicates.push({ lineNumber, rawLine: token, youtubeVideoId: ytId });
        return;
      }
      seenIds.add(ytId);
      valid.push({
        lineNumber,
        rawLine: token,
        url: getCanonicalYouTubeUrl(ytId),
        youtubeVideoId: ytId,
        customTitle: '',
      });
    });
  });

  return { valid, invalid, duplicates };
}

export interface YouTubeOEmbedInfo {
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
  status: 'ok' | 'embed_disabled' | 'not_found' | 'unknown';
}

/**
 * Checks YouTube's free, keyless public oEmbed endpoint to fetch video title
 * and detect embedding restrictions or deleted/private videos.
 * Never throws; returns `status: 'unknown'` on network/timeout errors.
 */
export async function fetchYouTubeOEmbedInfo(
  videoId: string,
  timeoutMs = 4500
): Promise<YouTubeOEmbedInfo> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const targetUrl = getCanonicalYouTubeUrl(videoId);
    const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      targetUrl
    )}&format=json`;
    const response = await fetch(endpoint, { signal: controller.signal });
    if (response.status === 401 || response.status === 403) {
      return { status: 'embed_disabled' };
    }
    if (response.status === 404) {
      return { status: 'not_found' };
    }
    if (!response.ok) {
      return { status: 'unknown' };
    }
    const data = (await response.json()) as {
      title?: unknown;
      author_name?: unknown;
      thumbnail_url?: unknown;
    };
    return {
      status: 'ok',
      title: typeof data.title === 'string' ? data.title.trim() : undefined,
      authorName: typeof data.author_name === 'string' ? data.author_name.trim() : undefined,
      thumbnailUrl:
        typeof data.thumbnail_url === 'string' && isValidHttpsUrl(data.thumbnail_url)
          ? data.thumbnail_url
          : undefined,
    };
  } catch {
    return { status: 'unknown' };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export function validateVideoFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasMp4Ext = MEDIA_LIMITS.allowedVideoExtensions.some((ext) => lowerName.endsWith(ext));
  const mime = (file.type || '').toLowerCase();
  const isExplicitMp4Mime = (MEDIA_LIMITS.allowedVideoMimeTypes as readonly string[]).includes(mime);
  // Mobile gallery pickers (especially Android) sometimes provide video/mp4 without a .mp4 suffix in file.name.
  // Require either an explicit video/mp4 MIME type OR a .mp4 filename when MIME type is empty.
  const isValidMp4 = isExplicitMp4Mime || (mime === '' && hasMp4Ext);

  if (!isValidMp4) {
    return 'Only MP4 video files (.mp4) are supported. Please choose an MP4 video from your gallery.';
  }
  if (file.size <= 0) {
    return 'The selected video file appears to be empty.';
  }
  if (file.size > MEDIA_LIMITS.maxVideoSizeBytes) {
    return `Video file is too large (${formatFileSize(file.size)}). Maximum allowed size is ${MEDIA_LIMITS.maxVideoSizeMB} MB to stay within free-plan limits.`;
  }
  return null;
}

export function validateThumbnailFile(file: File): string | null {
  const isAllowed = (MEDIA_LIMITS.allowedImageMimeTypes as readonly string[]).includes(file.type);
  if (!isAllowed) {
    return 'Thumbnail must be a JPG, PNG, or WebP image.';
  }
  if (file.size <= 0) {
    return 'The selected thumbnail image appears to be empty.';
  }
  if (file.size > MEDIA_LIMITS.maxThumbnailSizeBytes) {
    return `Thumbnail is too large (${formatFileSize(file.size)}). Maximum allowed size is ${MEDIA_LIMITS.maxThumbnailSizeMB} MB.`;
  }
  return null;
}

export function formatUploadDate(isoString?: string): string {
  if (!isoString) return 'Recently';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatViewsCount(count?: number): string {
  const safe = typeof count === 'number' && Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  if (safe === 0) return '0 views';
  if (safe === 1) return '1 view';
  if (safe < 1000) return `${safe} views`;
  if (safe < 1_000_000) {
    const val = safe / 1000;
    return `${val >= 100 ? Math.round(val) : Number(val.toFixed(1))}K views`;
  }
  const val = safe / 1_000_000;
  return `${val >= 100 ? Math.round(val) : Number(val.toFixed(1))}M views`;
}

export function formatRelativeDate(isoString?: string): string {
  if (!isoString) return 'Recently';
  const date = new Date(isoString);
  const time = date.getTime();
  if (Number.isNaN(time)) return 'Recently';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return '1 day ago';
  if (diffDay < 30) return `${diffDay} days ago`;
  const diffMonth = Math.floor(diffDay / 30);
  if (diffMonth === 1) return '1 month ago';
  if (diffMonth < 12) return `${diffMonth} months ago`;
  return formatUploadDate(isoString);
}

export function sanitizeStorageFileName(name: string, fallback = 'file'): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export function sanitizeVideoStorageFileName(name: string): string {
  const base = sanitizeStorageFileName(name, 'video.mp4').replace(/\.mp4$/i, '').slice(0, 76);
  return `${base || 'video'}.mp4`;
}

export function sanitizeThumbnailStorageFileName(name: string, mimeType?: string): string {
  const extFromMime =
    mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const cleaned = sanitizeStorageFileName(name, `thumb.${extFromMime}`);
  if (/\.(jpg|jpeg|png|webp)$/i.test(cleaned)) {
    return cleaned;
  }
  return `${cleaned.slice(0, 75)}.${extFromMime}`;
}

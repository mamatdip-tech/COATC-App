export const MEDIA_LIMITS = {
  maxVideoSizeMB: 20,
  maxVideoSizeBytes: 20 * 1024 * 1024, // 20 MB per video (Spark free-plan guard)
  maxThumbnailSizeMB: 2,
  maxThumbnailSizeBytes: 2 * 1024 * 1024, // 2 MB per thumbnail
  maxVideosPerUser: 10, // Prevent excessive storage / quota usage
  maxYouTubeBatchSize: 10, // Up to 10 YouTube links in a single submission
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

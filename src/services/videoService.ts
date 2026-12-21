import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  startAfter,
  limit,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch,
  increment,
  Timestamp,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  UploadTask,
} from 'firebase/storage';
import { db, storage, handleFirestoreError, getFriendlyFirestoreError, OperationType } from './firebase';
import {
  ReportRecord,
  VideoContent,
  VideoModerationStatus,
  VideoSourceType,
  VideoVisibility,
} from '../types';
import {
  DEFAULT_VIDEO_THUMBNAIL,
  MEDIA_LIMITS,
  getCanonicalYouTubeUrl,
  getYouTubeThumbnailUrl,
  isValidHttpsUrl,
  parseYouTubeVideoId,
  sanitizeThumbnailStorageFileName,
  sanitizeVideoStorageFileName,
  validateThumbnailFile,
  validateVideoFile,
} from '../config/media';
import { getDistrictById } from '../config/districts';

export interface UploadHandle {
  promise: Promise<{ downloadUrl: string; storagePath: string }>;
  cancel: () => void;
}

export interface CreateVideoParams {
  ownerId: string;
  ownerName: string;
  ownerPhotoURL?: string;
  title: string;
  description: string;
  category: string;
  districtId: string;
  town: string;
  sourceType: VideoSourceType;
  videoUrl: string;
  youtubeVideoId?: string;
  thumbnailUrl?: string;
  storagePath?: string;
  thumbnailStoragePath?: string;
  fileSize: number;
  durationSeconds?: number;
  visibility: VideoVisibility;
  isAdmin?: boolean;
  /** Optional pre-fetched user videos to avoid redundant Firestore queries during batch saves */
  existingVideosCache?: VideoContent[];
}

export interface YouTubeBatchItemInput {
  entryId: string;
  url: string;
  title: string;
  description: string;
  category: string;
  districtId: string;
  town: string;
  thumbnailUrl?: string;
  visibility: VideoVisibility;
}

export interface YouTubeBatchItemResult {
  entryId: string;
  title: string;
  youtubeVideoId?: string;
  status: 'saved' | 'failed';
  error?: string;
  video?: VideoContent;
}

export interface UpdateVideoMetadataParams {
  title: string;
  description: string;
  category: string;
  districtId: string;
  town: string;
  thumbnailUrl?: string;
  visibility: VideoVisibility;
}

function toISOStringSafe(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function normalizeVideoDoc(id: string, raw: Record<string, unknown>): VideoContent {
  const ownerId = typeof raw.ownerId === 'string' ? raw.ownerId : typeof raw.creatorId === 'string' ? raw.creatorId : '';
  const ownerName =
    typeof raw.ownerName === 'string' && raw.ownerName
      ? raw.ownerName
      : typeof raw.creatorName === 'string' && raw.creatorName
      ? raw.creatorName
      : 'COATC Member';
  const districtId = typeof raw.districtId === 'string' ? raw.districtId : '';
  const districtName =
    typeof raw.district === 'string' && raw.district
      ? raw.district
      : districtId
      ? getDistrictById(districtId)?.name || ''
      : '';
  const sourceType: VideoSourceType = raw.sourceType === 'youtube' ? 'youtube' : 'original';
  const visibility: VideoVisibility = raw.visibility === 'private' ? 'private' : 'public';
  const rawStatus = raw.status;
  const status: VideoModerationStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'removed' || rawStatus === 'pending'
      ? rawStatus
      : 'pending';

  return {
    id,
    ownerId,
    ownerName,
    creatorId: typeof raw.creatorId === 'string' && raw.creatorId ? raw.creatorId : ownerId,
    creatorName: typeof raw.creatorName === 'string' && raw.creatorName ? raw.creatorName : ownerName,
    creatorPhotoURL:
      typeof raw.creatorPhotoURL === 'string' && raw.creatorPhotoURL
        ? raw.creatorPhotoURL
        : typeof raw.ownerPhotoURL === 'string' && raw.ownerPhotoURL
        ? raw.ownerPhotoURL
        : undefined,
    title: typeof raw.title === 'string' ? raw.title : 'Untitled Video',
    description: typeof raw.description === 'string' ? raw.description : '',
    category: typeof raw.category === 'string' && raw.category ? raw.category : 'Odia Kirtan',
    districtId,
    district: districtName,
    town: typeof raw.town === 'string' ? raw.town : '',
    sourceType,
    videoUrl: typeof raw.videoUrl === 'string' ? raw.videoUrl : '',
    youtubeVideoId: typeof raw.youtubeVideoId === 'string' && raw.youtubeVideoId ? raw.youtubeVideoId : undefined,
    thumbnailUrl:
      typeof raw.thumbnailUrl === 'string' && raw.thumbnailUrl
        ? raw.thumbnailUrl
        : DEFAULT_VIDEO_THUMBNAIL,
    storagePath: typeof raw.storagePath === 'string' && raw.storagePath ? raw.storagePath : undefined,
    thumbnailStoragePath:
      typeof raw.thumbnailStoragePath === 'string' && raw.thumbnailStoragePath
        ? raw.thumbnailStoragePath
        : undefined,
    fileSize: typeof raw.fileSize === 'number' ? raw.fileSize : 0,
    visibility,
    status,
    durationSeconds: typeof raw.durationSeconds === 'number' ? raw.durationSeconds : 0,
    viewsCount: typeof raw.viewsCount === 'number' ? raw.viewsCount : 0,
    uniqueViewersCount: typeof raw.uniqueViewersCount === 'number' ? raw.uniqueViewersCount : 0,
    qualifiedViewsCount: typeof raw.qualifiedViewsCount === 'number' ? raw.qualifiedViewsCount : 0,
    totalWatchSeconds: typeof raw.totalWatchSeconds === 'number' ? raw.totalWatchSeconds : 0,
    likesCount: typeof raw.likesCount === 'number' ? raw.likesCount : 0,
    sharesCount: typeof raw.sharesCount === 'number' ? raw.sharesCount : 0,
    savesCount: typeof raw.savesCount === 'number' ? raw.savesCount : 0,
    isMonetizable: raw.isMonetizable === true,
    createdAt: toISOStringSafe(raw.createdAt),
    updatedAt: toISOStringSafe(raw.updatedAt),
  };
}

function sortByNewest<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export function getFriendlyStorageError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error);

  switch (code) {
    case 'storage/bucket-not-found':
      return 'Firebase Storage bucket is not provisioned on this project. No video was uploaded. Enable free-tier Storage in Firebase Console or publish via YouTube URL instead.';
    case 'storage/project-not-found':
      return 'Firebase project was not found for Storage. Please verify firebase-applet-config.json.';
    case 'storage/unauthorized':
      return 'Upload blocked by Firebase Storage rules. Make sure you are signed in and Storage rules allow uploads under your user folder.';
    case 'storage/canceled':
      return 'Upload cancelled.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage free quota has been exceeded. Upload stopped to protect costs. Try again later or use a YouTube link.';
    case 'storage/unauthenticated':
      return 'Please sign in before uploading a video.';
    case 'storage/retry-limit-exceeded':
      return 'Network timeout while uploading. Please check your mobile internet connection and try again.';
    case 'storage/unknown':
      if (message.includes('404') || message.includes('Not Found')) {
        return 'Firebase Storage is not initialized on this project (404 Not Found). Please use a YouTube link or external HTTPS video URL until Storage is enabled in Firebase Console.';
      }
      return 'Upload failed due to a Storage service error. Please verify Firebase Storage is enabled in Firebase Console.';
    default:
      if (message.includes('404') || message.includes('Not Found')) {
        return 'Firebase Storage is not available on this project yet (404 Not Found). Please use a YouTube link or external HTTPS video URL.';
      }
      return message || 'Video upload failed. Please try again.';
  }
}

export function uploadVideoFileToStorage(
  file: File,
  ownerId: string,
  onProgress: (percent: number) => void
): UploadHandle {
  const validationError = validateVideoFile(file);
  if (validationError) {
    return {
      promise: Promise.reject(new Error(validationError)),
      cancel: () => {},
    };
  }
  const safeName = sanitizeVideoStorageFileName(file.name);
  const storagePath = `videos/${ownerId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const task: UploadTask = uploadBytesResumable(storageRef, file, {
    contentType: 'video/mp4',
    cacheControl: 'public,max-age=3600',
  });

  const promise = new Promise<{ downloadUrl: string; storagePath: string }>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        const pct = snapshot.totalBytes > 0
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        onProgress(pct);
      },
      (err) => {
        reject(new Error(getFriendlyStorageError(err)));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          onProgress(100);
          resolve({ downloadUrl, storagePath });
        } catch (err) {
          reject(new Error(getFriendlyStorageError(err)));
        }
      }
    );
  });

  return {
    promise,
    cancel: () => {
      try {
        task.cancel();
      } catch {
        // ignore cancel errors if already finished
      }
    },
  };
}

export function uploadThumbnailFileToStorage(
  file: File,
  ownerId: string
): UploadHandle {
  const validationError = validateThumbnailFile(file);
  if (validationError) {
    return {
      promise: Promise.reject(new Error(validationError)),
      cancel: () => {},
    };
  }
  const safeName = sanitizeThumbnailStorageFileName(file.name, file.type);
  const storagePath = `thumbnails/${ownerId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const task: UploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
    cacheControl: 'public,max-age=86400',
  });

  const promise = new Promise<{ downloadUrl: string; storagePath: string }>((resolve, reject) => {
    task.on(
      'state_changed',
      () => {},
      (err) => {
        reject(new Error(getFriendlyStorageError(err)));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({ downloadUrl, storagePath });
        } catch (err) {
          reject(new Error(getFriendlyStorageError(err)));
        }
      }
    );
  });

  return {
    promise,
    cancel: () => {
      try {
        task.cancel();
      } catch {
        // ignore
      }
    },
  };
}

export async function deleteStorageFileSafe(storagePath?: string): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch (err) {
    console.warn('Could not delete Storage file:', storagePath, err);
  }
}

export interface PublicVideosPageResult {
  videos: VideoContent[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  usedIndexFallback: boolean;
}

export function computeTrendingScore(video: VideoContent): number {
  return (video.viewsCount || 0) + (video.likesCount || 0) * 5;
}

function isMissingIndexError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : String(err);
  return code === 'failed-precondition' || msg.toLowerCase().includes('requires an index');
}

export async function fetchPublicVideosPage(options?: {
  pageSize?: number;
  lastDoc?: QueryDocumentSnapshot<DocumentData> | null;
}): Promise<PublicVideosPageResult> {
  const pageSize = Math.max(1, Math.min(30, options?.pageSize ?? 12));
  const cursor = options?.lastDoc ?? null;

  try {
    const constraints = [
      where('visibility', '==', 'public'),
      where('status', '==', 'approved'),
      orderBy('createdAt', 'desc'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize),
    ];
    const q = query(collection(db, 'videos'), ...constraints);
    const snap = await getDocs(q);
    const videos = snap.docs.map((d) =>
      normalizeVideoDoc(d.id, d.data() as Record<string, unknown>)
    );
    return {
      videos,
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === pageSize,
      usedIndexFallback: false,
    };
  } catch (err) {
    // Gracefully fall back ONLY when the composite index (visibility, status, createdAt) is missing.
    // Never swallow permission-denied or network errors.
    if (!isMissingIndexError(err)) {
      handleFirestoreError(err, OperationType.LIST, 'videos');
    }

    try {
      const fallbackLimit = Math.max(pageSize * 3, 36);
      const fallbackQuery = query(
        collection(db, 'videos'),
        where('visibility', '==', 'public'),
        where('status', '==', 'approved'),
        limit(fallbackLimit)
      );
      const snap = await getDocs(fallbackQuery);
      const videos = sortByNewest(
        snap.docs.map((d) => normalizeVideoDoc(d.id, d.data() as Record<string, unknown>))
      );
      return {
        videos,
        lastDoc: null,
        hasMore: false,
        usedIndexFallback: true,
      };
    } catch (fallbackErr) {
      handleFirestoreError(fallbackErr, OperationType.LIST, 'videos');
    }
  }
}

export async function fetchPublicVideos(): Promise<VideoContent[]> {
  const result = await fetchPublicVideosPage({ pageSize: 30 });
  return result.videos;
}

export async function fetchCreatorPublicVideos(
  ownerId: string,
  maxCount = 24
): Promise<VideoContent[]> {
  if (!ownerId.trim()) return [];
  try {
    const q = query(
      collection(db, 'videos'),
      where('ownerId', '==', ownerId),
      where('visibility', '==', 'public'),
      where('status', '==', 'approved'),
      limit(Math.max(1, Math.min(50, maxCount)))
    );
    const snap = await getDocs(q);
    return sortByNewest(
      snap.docs.map((d) => normalizeVideoDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `videos?ownerId=${ownerId}&public`);
  }
}

export async function fetchUserVideos(ownerId: string): Promise<VideoContent[]> {
  try {
    const q = query(
      collection(db, 'videos'),
      where('ownerId', '==', ownerId),
      limit(50)
    );
    const snap = await getDocs(q);
    return sortByNewest(
      snap.docs.map((d) => normalizeVideoDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `videos?ownerId=${ownerId}`);
  }
}

export function extractYouTubeIds(videos: VideoContent[]): Set<string> {
  const ids = new Set<string>();
  for (const v of videos) {
    if (v.youtubeVideoId) {
      ids.add(v.youtubeVideoId);
    } else if (v.sourceType === 'youtube' && v.videoUrl) {
      const parsed = parseYouTubeVideoId(v.videoUrl);
      if (parsed) ids.add(parsed);
    }
  }
  return ids;
}

export async function fetchAllVideosForAdmin(): Promise<VideoContent[]> {
  try {
    const q = query(collection(db, 'videos'), limit(60));
    const snap = await getDocs(q);
    return sortByNewest(
      snap.docs.map((d) => normalizeVideoDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'videos');
  }
}

export async function fetchUserLikedVideoIds(userId: string): Promise<string[]> {
  try {
    const q = query(
      collection(db, 'interactions'),
      where('userId', '==', userId),
      where('type', '==', 'like'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => (d.data() as { videoId?: string }).videoId)
      .filter((v): v is string => typeof v === 'string' && v.length > 0);
  } catch (err) {
    console.warn('Could not load liked videos:', err);
    return [];
  }
}

export async function createVideoRecord(params: CreateVideoParams): Promise<VideoContent> {
  const title = params.title.trim().slice(0, MEDIA_LIMITS.maxTitleLength);
  const description = params.description.trim().slice(0, MEDIA_LIMITS.maxDescriptionLength);
  const category = params.category.trim().slice(0, 80);
  const districtObj = getDistrictById(params.districtId);
  const districtName = (districtObj?.name || '').slice(0, 80);
  const town = params.town.trim().slice(0, 100);
  const videoUrl = params.videoUrl.trim();
  const thumbnailUrl = (params.thumbnailUrl || '').trim() || DEFAULT_VIDEO_THUMBNAIL;

  if (!title) throw new Error('Please enter a video title.');
  if (!category) throw new Error('Please select a category.');
  if (!districtObj) throw new Error('Please select a valid district in Odisha.');
  if (!town) throw new Error('Please select or enter a town.');
  if (!isValidHttpsUrl(videoUrl, MEDIA_LIMITS.maxUrlLength)) {
    throw new Error('Video URL must be a valid HTTPS link.');
  }
  if (!isValidHttpsUrl(thumbnailUrl, MEDIA_LIMITS.maxUrlLength)) {
    throw new Error('Thumbnail URL must be a valid HTTPS image link.');
  }
  if (params.fileSize < 0 || params.fileSize > MEDIA_LIMITS.maxVideoSizeBytes) {
    throw new Error(`File size exceeds maximum limit of ${MEDIA_LIMITS.maxVideoSizeMB} MB.`);
  }

  // Enforce per-user upload cap (cost protection on free plan) & duplicate YouTube check in 1 query
  const existing =
    params.existingVideosCache ?? (await fetchUserVideos(params.ownerId));
  if (!params.isAdmin && existing.length >= MEDIA_LIMITS.maxVideosPerUser) {
    throw new Error(
      `You have reached the free-plan limit of ${MEDIA_LIMITS.maxVideosPerUser} videos per account. Delete an older video before adding a new one.`
    );
  }
  if (params.sourceType === 'youtube' && params.youtubeVideoId) {
    const existingYouTubeIds = extractYouTubeIds(existing);
    if (existingYouTubeIds.has(params.youtubeVideoId)) {
      throw new Error('This YouTube video has already been added to your uploads.');
    }
  }

  const videoId = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const initialStatus: VideoModerationStatus = params.isAdmin ? 'approved' : 'pending';

  const payload: Record<string, unknown> = {
    id: videoId,
    ownerId: params.ownerId,
    ownerName: params.ownerName.trim().slice(0, 120) || 'COATC Member',
    creatorId: params.ownerId,
    creatorName: params.ownerName.trim().slice(0, 120) || 'COATC Member',
    title,
    description,
    category,
    districtId: districtObj.id,
    district: districtName,
    town,
    sourceType: params.sourceType,
    videoUrl,
    thumbnailUrl,
    fileSize: Math.round(params.fileSize),
    durationSeconds: Math.max(0, Math.min(86400, Math.round(params.durationSeconds || 0))),
    visibility: params.visibility,
    status: initialStatus,
    viewsCount: 0,
    likesCount: 0,
    sharesCount: 0,
    isMonetizable: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.ownerPhotoURL && isValidHttpsUrl(params.ownerPhotoURL, MEDIA_LIMITS.maxUrlLength)) {
    payload.ownerPhotoURL = params.ownerPhotoURL.trim();
    payload.creatorPhotoURL = params.ownerPhotoURL.trim();
  }
  if (params.youtubeVideoId) {
    payload.youtubeVideoId = params.youtubeVideoId.slice(0, 32);
  }
  if (params.storagePath) {
    payload.storagePath = params.storagePath.slice(0, 300);
  }
  if (params.thumbnailStoragePath) {
    payload.thumbnailStoragePath = params.thumbnailStoragePath.slice(0, 300);
  }

  try {
    await setDoc(doc(db, 'videos', videoId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `videos/${videoId}`);
  }

  return normalizeVideoDoc(videoId, {
    ...payload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Validates and saves up to 10 YouTube videos for the authenticated user as separate
 * Firestore documents inside `videos/{videoId}`. Uses a single bounded query to check
 * both duplicates and free-plan account limits, and reports per-video results cleanly.
 */
export async function createYouTubeVideosBatch(params: {
  ownerId: string;
  ownerName: string;
  ownerPhotoURL?: string;
  isAdmin?: boolean;
  items: YouTubeBatchItemInput[];
  onProgress?: (completed: number, total: number, lastResult: YouTubeBatchItemResult) => void;
}): Promise<YouTubeBatchItemResult[]> {
  const limitedItems = params.items.slice(0, MEDIA_LIMITS.maxYouTubeBatchSize);
  const total = limitedItems.length;
  if (total === 0) return [];

  // Single bounded read for duplicate detection & account quota enforcement
  const existingVideos = await fetchUserVideos(params.ownerId);
  const existingYouTubeIds = extractYouTubeIds(existingVideos);
  const savedBatchIds = new Set<string>();
  let totalCountAfterSaves = existingVideos.length;

  const results: YouTubeBatchItemResult[] = [];

  for (let i = 0; i < total; i++) {
    const item = limitedItems[i];
    const cleanTitle = item.title.trim().slice(0, MEDIA_LIMITS.maxTitleLength);
    const parsedId = parseYouTubeVideoId(item.url);

    const recordFailure = (error: string, ytId?: string) => {
      const res: YouTubeBatchItemResult = {
        entryId: item.entryId,
        title: cleanTitle || `Video #${i + 1}`,
        youtubeVideoId: ytId,
        status: 'failed',
        error,
      };
      results.push(res);
      params.onProgress?.(i + 1, total, res);
    };

    if (!parsedId) {
      recordFailure(
        'Invalid YouTube URL. Please use a valid youtube.com/watch, youtu.be, or YouTube Shorts link.'
      );
      continue;
    }

    if (savedBatchIds.has(parsedId)) {
      recordFailure('Duplicate YouTube URL in this submission batch.', parsedId);
      continue;
    }

    if (existingYouTubeIds.has(parsedId)) {
      recordFailure('This YouTube video is already saved in your uploads.', parsedId);
      continue;
    }

    if (!cleanTitle) {
      recordFailure('Please enter a video title.', parsedId);
      continue;
    }

    if (!item.category.trim()) {
      recordFailure('Please select a category.', parsedId);
      continue;
    }

    const districtObj = getDistrictById(item.districtId);
    if (!districtObj) {
      recordFailure('Please select a valid district in Odisha.', parsedId);
      continue;
    }

    const cleanTown = item.town.trim().slice(0, 100);
    if (!cleanTown) {
      recordFailure('Please select a town or city.', parsedId);
      continue;
    }

    const customThumb = (item.thumbnailUrl || '').trim();
    if (customThumb && !isValidHttpsUrl(customThumb, MEDIA_LIMITS.maxUrlLength)) {
      recordFailure('Optional thumbnail URL must start with https://', parsedId);
      continue;
    }

    if (!params.isAdmin && totalCountAfterSaves >= MEDIA_LIMITS.maxVideosPerUser) {
      recordFailure(
        `Free-plan limit reached (${MEDIA_LIMITS.maxVideosPerUser} videos per account). Delete an older video to add more.`,
        parsedId
      );
      continue;
    }

    const videoId = `vid_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 9)}`;
    const initialStatus: VideoModerationStatus = params.isAdmin ? 'approved' : 'pending';
    const canonicalUrl = getCanonicalYouTubeUrl(parsedId);
    const thumbnailUrl = customThumb || getYouTubeThumbnailUrl(parsedId);

    const payload: Record<string, unknown> = {
      id: videoId,
      ownerId: params.ownerId,
      ownerName: params.ownerName.trim().slice(0, 120) || 'COATC Member',
      creatorId: params.ownerId,
      creatorName: params.ownerName.trim().slice(0, 120) || 'COATC Member',
      title: cleanTitle,
      description: item.description.trim().slice(0, MEDIA_LIMITS.maxDescriptionLength),
      category: item.category.trim().slice(0, 80),
      districtId: districtObj.id,
      district: districtObj.name.slice(0, 80),
      town: cleanTown,
      sourceType: 'youtube',
      videoUrl: canonicalUrl,
      youtubeVideoId: parsedId,
      thumbnailUrl,
      fileSize: 0,
      durationSeconds: 0,
      visibility: item.visibility === 'private' ? 'private' : 'public',
      status: initialStatus,
      viewsCount: 0,
      likesCount: 0,
      sharesCount: 0,
      isMonetizable: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (params.ownerPhotoURL && isValidHttpsUrl(params.ownerPhotoURL, MEDIA_LIMITS.maxUrlLength)) {
      payload.ownerPhotoURL = params.ownerPhotoURL.trim();
      payload.creatorPhotoURL = params.ownerPhotoURL.trim();
    }

    try {
      await setDoc(doc(db, 'videos', videoId), payload);
      savedBatchIds.add(parsedId);
      existingYouTubeIds.add(parsedId);
      totalCountAfterSaves += 1;
      const saved = normalizeVideoDoc(videoId, {
        ...payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      const res: YouTubeBatchItemResult = {
        entryId: item.entryId,
        title: cleanTitle,
        youtubeVideoId: parsedId,
        status: 'saved',
        video: saved,
      };
      results.push(res);
      params.onProgress?.(i + 1, total, res);
    } catch (err: unknown) {
      // Preserve structured console diagnostics via handleFirestoreError-compatible logging
      console.error('Firestore Error (batch item): ', {
        path: `videos/${videoId}`,
        error: err instanceof Error ? err.message : String(err),
      });
      recordFailure(
        getFriendlyFirestoreError(err, 'Could not save this video to Firestore.'),
        parsedId
      );
    }
  }

  return results;
}

export async function updateVideoMetadata(
  videoId: string,
  data: UpdateVideoMetadataParams
): Promise<void> {
  const title = data.title.trim().slice(0, MEDIA_LIMITS.maxTitleLength);
  const description = data.description.trim().slice(0, MEDIA_LIMITS.maxDescriptionLength);
  const category = data.category.trim().slice(0, 80);
  const districtObj = getDistrictById(data.districtId);
  const town = data.town.trim().slice(0, 100);
  const thumbnailUrl = (data.thumbnailUrl || '').trim() || DEFAULT_VIDEO_THUMBNAIL;

  if (!title) throw new Error('Video title cannot be empty.');
  if (!districtObj) throw new Error('Please select a valid district in Odisha.');
  if (!town) throw new Error('Please select or enter a town.');
  if (!isValidHttpsUrl(thumbnailUrl, MEDIA_LIMITS.maxUrlLength)) {
    throw new Error('Thumbnail URL must be a valid HTTPS image link.');
  }

  try {
    await updateDoc(doc(db, 'videos', videoId), {
      title,
      description,
      category,
      districtId: districtObj.id,
      district: districtObj.name.slice(0, 80),
      town,
      thumbnailUrl,
      visibility: data.visibility,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `videos/${videoId}`);
  }
}

export async function moderateVideoStatus(
  videoId: string,
  status: VideoModerationStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'videos', videoId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `videos/${videoId}`);
  }
}

export async function deleteVideoRecord(video: VideoContent): Promise<void> {
  try {
    await deleteDoc(doc(db, 'videos', video.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `videos/${video.id}`);
  }

  // Clean up associated Storage objects (best-effort)
  await Promise.all([
    deleteStorageFileSafe(video.storagePath),
    deleteStorageFileSafe(video.thumbnailStoragePath),
  ]);
}

export async function toggleVideoLikeAtomic(
  videoId: string,
  userId: string,
  currentlyLiked: boolean
): Promise<void> {
  const likeId = `${videoId}_${userId}`;
  const likeRef = doc(db, 'interactions', likeId);
  const videoRef = doc(db, 'videos', videoId);
  const batch = writeBatch(db);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(videoRef, {
      likesCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(likeRef, {
      id: likeId,
      userId,
      videoId,
      type: 'like',
      createdAt: serverTimestamp(),
    });
    batch.update(videoRef, {
      likesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `videos/${videoId}`);
  }
}

const VIEW_SESSION_PREFIX = 'coatc_viewed_';

/**
 * Records a single genuine unique view per signed-in user per video using a non-deletable
 * Firestore view receipt (`/interactions/{videoId}_view_{userId}`) paired atomically with
 * `viewsCount + 1` on `videos/{videoId}`. Deduplicates via sessionStorage and `getDoc`
 * so repeated playback never triggers wasted writes or rejected rules errors.
 */
export async function recordUniqueVideoView(
  videoId: string,
  userId: string
): Promise<boolean> {
  if (!videoId || !userId) return false;
  const sessionKey = `${VIEW_SESSION_PREFIX}${userId}_${videoId}`;
  try {
    if (sessionStorage.getItem(sessionKey) === '1') {
      return false;
    }
  } catch {
    // sessionStorage unavailable (e.g., strict privacy mode)
  }

  const receiptId = `${videoId}_view_${userId}`;
  const receiptRef = doc(db, 'interactions', receiptId);
  const videoRef = doc(db, 'videos', videoId);

  try {
    const existingReceipt = await getDoc(receiptRef);
    if (existingReceipt.exists()) {
      try {
        sessionStorage.setItem(sessionKey, '1');
      } catch {
        // ignore storage errors
      }
      return false;
    }

    const batch = writeBatch(db);
    batch.set(receiptRef, {
      id: receiptId,
      userId,
      videoId,
      type: 'view',
      createdAt: serverTimestamp(),
    });
    batch.update(videoRef, {
      viewsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    try {
      sessionStorage.setItem(sessionKey, '1');
    } catch {
      // ignore storage errors
    }
    return true;
  } catch (err) {
    // Non-fatal telemetry: log diagnostic without interrupting video playback
    console.warn('Could not record unique view receipt:', {
      videoId,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

export async function submitVideoReport(params: {
  reporterId: string;
  reporterEmail?: string;
  videoId: string;
  reason: ReportRecord['reason'];
  details: string;
}): Promise<void> {
  const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload: Record<string, unknown> = {
    id: reportId,
    reporterId: params.reporterId,
    targetId: params.videoId,
    targetType: 'video',
    reason: params.reason,
    details: params.details.trim().slice(0, 500),
    status: 'Reported',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.reporterEmail) {
    payload.reporterEmail = params.reporterEmail.slice(0, 200);
  }
  try {
    await setDoc(doc(db, 'reports', reportId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function fetchReportsForAdmin(): Promise<ReportRecord[]> {
  try {
    const q = query(collection(db, 'reports'), limit(50));
    const snap = await getDocs(q);
    return sortByNewest(
      snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          reporterId: typeof raw.reporterId === 'string' ? raw.reporterId : '',
          reporterEmail: typeof raw.reporterEmail === 'string' ? raw.reporterEmail : undefined,
          targetId: typeof raw.targetId === 'string' ? raw.targetId : '',
          targetType: (raw.targetType as ReportRecord['targetType']) || 'video',
          reason: (raw.reason as ReportRecord['reason']) || 'other',
          details: typeof raw.details === 'string' ? raw.details : '',
          status: (raw.status as ReportRecord['status']) || 'Reported',
          createdAt: toISOStringSafe(raw.createdAt),
          updatedAt: toISOStringSafe(raw.updatedAt),
        };
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function updateReportStatus(
  reportId: string,
  status: ReportRecord['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

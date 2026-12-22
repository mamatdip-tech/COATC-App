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
import { db, handleFirestoreError, getFriendlyFirestoreError, OperationType } from './firebase';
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
} from '../config/media';
import { getDistrictById } from '../config/districts';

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
  /** Optional updated YouTube URL (validated strictly before saving) */
  youtubeUrl?: string;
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
  const rawVideoUrl = typeof raw.videoUrl === 'string' ? raw.videoUrl : '';
  const storedYouTubeId =
    typeof raw.youtubeVideoId === 'string' && raw.youtubeVideoId.trim()
      ? raw.youtubeVideoId.trim()
      : undefined;
  const resolvedYouTubeId = storedYouTubeId || parseYouTubeVideoId(rawVideoUrl) || undefined;
  const sourceType: VideoSourceType =
    raw.sourceType === 'youtube' || resolvedYouTubeId ? 'youtube' : 'original';
  const visibility: VideoVisibility = raw.visibility === 'private' ? 'private' : 'public';
  const rawStatus = raw.status;
  const status: VideoModerationStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'removed' || rawStatus === 'pending'
      ? rawStatus
      : 'pending';
  const rawThumbnail = typeof raw.thumbnailUrl === 'string' ? raw.thumbnailUrl.trim() : '';
  const thumbnailUrl =
    rawThumbnail && rawThumbnail !== DEFAULT_VIDEO_THUMBNAIL
      ? rawThumbnail
      : resolvedYouTubeId
      ? getYouTubeThumbnailUrl(resolvedYouTubeId)
      : rawThumbnail || DEFAULT_VIDEO_THUMBNAIL;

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
    videoUrl: rawVideoUrl,
    youtubeVideoId: resolvedYouTubeId,
    thumbnailUrl,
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

export type VideoSortOrder =
  | 'latest'
  | 'oldest'
  | 'most_viewed'
  | 'most_liked'
  | 'trending'
  | 'title_asc';

export async function fetchPublicVideosPage(options?: {
  pageSize?: number;
  lastDoc?: QueryDocumentSnapshot<DocumentData> | null;
  sortBy?: VideoSortOrder;
  forceNoOrderIndex?: boolean;
}): Promise<PublicVideosPageResult> {
  const pageSize = Math.max(1, Math.min(48, options?.pageSize ?? 12));
  const cursor = options?.lastDoc ?? null;
  const sortBy = options?.sortBy ?? 'latest';

  // Use unordered cursor pagination immediately if previous page already fell back
  if (!options?.forceNoOrderIndex) {
    try {
      const orderField =
        sortBy === 'most_viewed'
          ? 'viewsCount'
          : sortBy === 'most_liked'
          ? 'likesCount'
          : 'createdAt';
      const orderDir = sortBy === 'oldest' ? 'asc' : 'desc';

      const constraints = [
        where('visibility', '==', 'public'),
        where('status', '==', 'approved'),
        orderBy(orderField, orderDir),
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
      // Gracefully fall back ONLY when the composite index is missing.
      // Never swallow permission-denied or network errors.
      if (!isMissingIndexError(err)) {
        handleFirestoreError(err, OperationType.LIST, 'videos');
      }
    }
  }

  // Index-free cursor pagination: reaches 100% of approved public videos without any composite index!
  try {
    const fallbackConstraints = [
      where('visibility', '==', 'public'),
      where('status', '==', 'approved'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize),
    ];
    const fallbackQuery = query(collection(db, 'videos'), ...fallbackConstraints);
    const snap = await getDocs(fallbackQuery);
    const videos = sortByNewest(
      snap.docs.map((d) => normalizeVideoDoc(d.id, d.data() as Record<string, unknown>))
    );
    return {
      videos,
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === pageSize,
      usedIndexFallback: true,
    };
  } catch (fallbackErr) {
    handleFirestoreError(fallbackErr, OperationType.LIST, 'videos');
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

export interface PaginatedVideosResult {
  videos: VideoContent[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchUserVideosPage(
  ownerId: string,
  options?: {
    pageSize?: number;
    lastDoc?: QueryDocumentSnapshot<DocumentData> | null;
  }
): Promise<PaginatedVideosResult> {
  const pageSize = Math.max(1, Math.min(60, options?.pageSize ?? 24));
  const cursor = options?.lastDoc ?? null;

  try {
    const q = query(
      collection(db, 'videos'),
      where('ownerId', '==', ownerId),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize)
    );
    const snap = await getDocs(q);
    return {
      videos: sortByNewest(
        snap.docs.map((d) => normalizeVideoDoc(d.id, d.data() as Record<string, unknown>))
      ),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === pageSize,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `videos?ownerId=${ownerId}`);
  }
}

export async function fetchUserVideos(ownerId: string, maxCount = 50): Promise<VideoContent[]> {
  const page = await fetchUserVideosPage(ownerId, { pageSize: maxCount });
  return page.videos;
}

/**
 * Quota-efficient duplicate YouTube ID lookup for an owner.
 * Queries only the candidate IDs in Firestore `in` chunks of 30 (max allowed by Firestore).
 * Falls back gracefully to a bounded owner query if a composite index is unavailable.
 */
export async function findExistingYouTubeIdsForUser(
  ownerId: string,
  candidateIds: string[]
): Promise<Set<string>> {
  const uniqueIds = Array.from(new Set(candidateIds.filter((id) => /^[a-zA-Z0-9_-]{11}$/.test(id))));
  const found = new Set<string>();
  if (!ownerId || uniqueIds.length === 0) return found;

  const CHUNK_SIZE = 30;
  try {
    for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
      const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
      const q = query(
        collection(db, 'videos'),
        where('ownerId', '==', ownerId),
        where('youtubeVideoId', 'in', chunk)
      );
      const snap = await getDocs(q);
      snap.docs.forEach((d) => {
        const ytId = (d.data() as { youtubeVideoId?: unknown }).youtubeVideoId;
        if (typeof ytId === 'string' && ytId) {
          found.add(ytId);
        }
      });
    }
    return found;
  } catch (err) {
    if (!isMissingIndexError(err)) {
      console.warn('Could not run duplicate YouTube ID check:', err);
      return found;
    }
    // Index-free fallback: inspect owner's recent videos (bounded for quota safety)
    try {
      const recent = await fetchUserVideos(ownerId, 100);
      const recentSet = extractYouTubeIds(recent);
      uniqueIds.forEach((id) => {
        if (recentSet.has(id)) found.add(id);
      });
    } catch {
      // Non-blocking fallback
    }
    return found;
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

export async function fetchAllVideosForAdminPage(options?: {
  pageSize?: number;
  lastDoc?: QueryDocumentSnapshot<DocumentData> | null;
}): Promise<PaginatedVideosResult> {
  const pageSize = Math.max(1, Math.min(100, options?.pageSize ?? 40));
  const cursor = options?.lastDoc ?? null;

  try {
    const q = query(
      collection(db, 'videos'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize)
    );
    const snap = await getDocs(q);
    return {
      videos: sortByNewest(
        snap.docs.map((d) => normalizeVideoDoc(d.id, d.data() as Record<string, unknown>))
      ),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === pageSize,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'videos');
  }
}

export async function fetchAllVideosForAdmin(): Promise<VideoContent[]> {
  const page = await fetchAllVideosForAdminPage({ pageSize: 60 });
  return page.videos;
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

  // Duplicate YouTube check only (zero arbitrary per-user video count cap)
  if (params.sourceType === 'youtube' && params.youtubeVideoId) {
    const existingYouTubeIds = params.existingVideosCache
      ? extractYouTubeIds(params.existingVideosCache)
      : await findExistingYouTubeIdsForUser(params.ownerId, [params.youtubeVideoId]);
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
 * Validates and saves any number of YouTube videos for the authenticated user as separate
 * Firestore documents inside `videos/{videoId}` with zero arbitrary count cap.
 * Writes in safe Firestore `writeBatch` chunks (default 25, well below Firestore's 500-op limit),
 * falling back to per-item writes only if a chunk fails so valid items still succeed.
 */
export async function createYouTubeVideosBatch(params: {
  ownerId: string;
  ownerName: string;
  ownerPhotoURL?: string;
  isAdmin?: boolean;
  items: YouTubeBatchItemInput[];
  onProgress?: (completed: number, total: number, lastResult: YouTubeBatchItemResult) => void;
}): Promise<YouTubeBatchItemResult[]> {
  const items = params.items;
  const total = items.length;
  if (total === 0) return [];

  // Extract candidate YouTube IDs upfront for a quota-friendly duplicate lookup
  const candidateIds = items
    .map((item) => parseYouTubeVideoId(item.url))
    .filter((id): id is string => Boolean(id));
  const existingYouTubeIds = await findExistingYouTubeIdsForUser(params.ownerId, candidateIds);
  const savedBatchIds = new Set<string>();

  const results: YouTubeBatchItemResult[] = [];
  let completed = 0;

  interface PreparedWrite {
    entryId: string;
    videoId: string;
    title: string;
    youtubeVideoId: string;
    payload: Record<string, unknown>;
  }

  const prepared: PreparedWrite[] = [];
  const initialStatus: VideoModerationStatus = params.isAdmin ? 'approved' : 'pending';
  const cleanOwnerName = params.ownerName.trim().slice(0, 120) || 'COATC Member';
  const cleanOwnerPhoto =
    params.ownerPhotoURL && isValidHttpsUrl(params.ownerPhotoURL, MEDIA_LIMITS.maxUrlLength)
      ? params.ownerPhotoURL.trim()
      : undefined;

  for (let i = 0; i < total; i++) {
    const item = items[i];
    const cleanTitle = item.title.trim().slice(0, MEDIA_LIMITS.maxTitleLength);
    const parsedId = parseYouTubeVideoId(item.url);

    const recordFailure = (error: string, ytId?: string) => {
      completed += 1;
      const res: YouTubeBatchItemResult = {
        entryId: item.entryId,
        title: cleanTitle || `Video #${i + 1}`,
        youtubeVideoId: ytId,
        status: 'failed',
        error,
      };
      results.push(res);
      params.onProgress?.(completed, total, res);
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

    const videoId = `vid_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 9)}`;
    const canonicalUrl = getCanonicalYouTubeUrl(parsedId);
    const thumbnailUrl = customThumb || getYouTubeThumbnailUrl(parsedId);

    const payload: Record<string, unknown> = {
      id: videoId,
      ownerId: params.ownerId,
      ownerName: cleanOwnerName,
      creatorId: params.ownerId,
      creatorName: cleanOwnerName,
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

    if (cleanOwnerPhoto) {
      payload.ownerPhotoURL = cleanOwnerPhoto;
      payload.creatorPhotoURL = cleanOwnerPhoto;
    }

    savedBatchIds.add(parsedId);
    prepared.push({
      entryId: item.entryId,
      videoId,
      title: cleanTitle,
      youtubeVideoId: parsedId,
      payload,
    });
  }

  // Commit prepared writes in safe Firestore batch chunks (25 docs per commit, far below 500 limit)
  const chunkSize = MEDIA_LIMITS.firestoreWriteChunkSize;
  for (let start = 0; start < prepared.length; start += chunkSize) {
    const chunk = prepared.slice(start, start + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((p) => {
      batch.set(doc(db, 'videos', p.videoId), p.payload);
    });

    try {
      await batch.commit();
      const nowIso = new Date().toISOString();
      chunk.forEach((p) => {
        existingYouTubeIds.add(p.youtubeVideoId);
        completed += 1;
        const saved = normalizeVideoDoc(p.videoId, {
          ...p.payload,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        const res: YouTubeBatchItemResult = {
          entryId: p.entryId,
          title: p.title,
          youtubeVideoId: p.youtubeVideoId,
          status: 'saved',
          video: saved,
        };
        results.push(res);
        params.onProgress?.(completed, total, res);
      });
    } catch (chunkErr) {
      console.warn('Batch chunk commit failed; retrying items individually:', chunkErr);
      for (const p of chunk) {
        try {
          await setDoc(doc(db, 'videos', p.videoId), p.payload);
          existingYouTubeIds.add(p.youtubeVideoId);
          completed += 1;
          const nowIso = new Date().toISOString();
          const saved = normalizeVideoDoc(p.videoId, {
            ...p.payload,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          const res: YouTubeBatchItemResult = {
            entryId: p.entryId,
            title: p.title,
            youtubeVideoId: p.youtubeVideoId,
            status: 'saved',
            video: saved,
          };
          results.push(res);
          params.onProgress?.(completed, total, res);
        } catch (err: unknown) {
          console.error('Firestore Error (batch item): ', {
            path: `videos/${p.videoId}`,
            error: err instanceof Error ? err.message : String(err),
          });
          completed += 1;
          const res: YouTubeBatchItemResult = {
            entryId: p.entryId,
            title: p.title,
            youtubeVideoId: p.youtubeVideoId,
            status: 'failed',
            error: getFriendlyFirestoreError(err, 'Could not save this video to Firestore.'),
          };
          results.push(res);
          params.onProgress?.(completed, total, res);
        }
      }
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
  const customThumb = (data.thumbnailUrl || '').trim();

  if (!title) throw new Error('Video title cannot be empty.');
  if (!districtObj) throw new Error('Please select a valid district in Odisha.');
  if (!town) throw new Error('Please select or enter a town.');

  const updates: Record<string, unknown> = {
    title,
    description,
    category,
    districtId: districtObj.id,
    district: districtObj.name.slice(0, 80),
    town,
    visibility: data.visibility,
    updatedAt: serverTimestamp(),
  };

  let parsedYouTubeId: string | null = null;
  if (typeof data.youtubeUrl === 'string' && data.youtubeUrl.trim().length > 0) {
    parsedYouTubeId = parseYouTubeVideoId(data.youtubeUrl);
    if (!parsedYouTubeId) {
      throw new Error(
        'Invalid YouTube URL. Please use a valid youtube.com/watch, youtu.be, or YouTube Shorts link.'
      );
    }
    updates.sourceType = 'youtube';
    updates.youtubeVideoId = parsedYouTubeId;
    updates.videoUrl = getCanonicalYouTubeUrl(parsedYouTubeId);
    updates.fileSize = 0;
  }

  const finalThumbnail =
    customThumb ||
    (parsedYouTubeId ? getYouTubeThumbnailUrl(parsedYouTubeId) : DEFAULT_VIDEO_THUMBNAIL);

  if (!isValidHttpsUrl(finalThumbnail, MEDIA_LIMITS.maxUrlLength)) {
    throw new Error('Thumbnail URL must be a valid HTTPS image link.');
  }
  updates.thumbnailUrl = finalThumbnail;

  try {
    await updateDoc(doc(db, 'videos', videoId), updates);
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

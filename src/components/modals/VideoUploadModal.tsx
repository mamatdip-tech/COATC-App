import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Youtube,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Lock,
  Globe,
  Plus,
  Trash2,
  Play,
  EyeOff,
  ListPlus,
  Sparkles,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { YouTubeEmbedPlayer } from '../common/YouTubeEmbedPlayer';
import { useAuth } from '../../context/AuthContext';
import { ODISHA_DISTRICTS, getTownsForDistrict } from '../../config/districts';
import {
  DEFAULT_VIDEO_THUMBNAIL,
  MEDIA_LIMITS,
  fetchYouTubeOEmbedInfo,
  getYouTubeThumbnailUrl,
  isValidHttpsUrl,
  parseBulkYouTubeInput,
  parseYouTubeVideoId,
} from '../../config/media';
import { getFriendlyFirestoreError } from '../../services/firebase';
import {
  YouTubeBatchItemInput,
  YouTubeBatchItemResult,
  createYouTubeVideosBatch,
  findExistingYouTubeIdsForUser,
  updateVideoMetadata,
} from '../../services/videoService';
import { VideoContent, VideoVisibility } from '../../types';

interface VideoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: string[];
  editingVideo?: VideoContent | null;
  onSaved: (video?: VideoContent) => void;
}

type AddModeTab = 'form' | 'bulk';

interface YouTubeEntryDraft {
  entryId: string;
  url: string;
  title: string;
  description: string;
  category: string;
  districtId: string;
  town: string;
  thumbnailUrl: string;
  visibility: VideoVisibility;
  showPreview: boolean;
  embedStatus?: 'ok' | 'embed_disabled' | 'not_found' | 'unknown';
  checkingInfo?: boolean;
  saveStatus?: 'idle' | 'saving' | 'saved' | 'failed';
  saveError?: string;
}

function createEntryId(): string {
  return `yt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function createBlankYouTubeEntry(defaults: {
  category: string;
  districtId: string;
  town: string;
  visibility?: VideoVisibility;
}): YouTubeEntryDraft {
  return {
    entryId: createEntryId(),
    url: '',
    title: '',
    description: '',
    category: defaults.category,
    districtId: defaults.districtId,
    town: defaults.town,
    thumbnailUrl: '',
    visibility: defaults.visibility || 'public',
    showPreview: false,
    saveStatus: 'idle',
  };
}

export const VideoUploadModal: React.FC<VideoUploadModalProps> = ({
  isOpen,
  onClose,
  categories,
  editingVideo,
  onSaved,
}) => {
  const { currentUser, userProfile, isAdmin } = useAuth();
  const isEditing = Boolean(editingVideo);

  const [addTab, setAddTab] = useState<AddModeTab>('form');

  // Edit-mode state (supports editing YouTube URL + all metadata)
  const [editYoutubeUrl, setEditYoutubeUrl] = useState('');
  const [editShowPreview, setEditShowPreview] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Odia Kirtan');
  const [districtId, setDistrictId] = useState(userProfile?.districtId || 'khordha');
  const [town, setTown] = useState(
    userProfile?.town ||
      getTownsForDistrict(userProfile?.districtId || 'khordha')[0] ||
      'Bhubaneswar'
  );
  const [visibility, setVisibility] = useState<VideoVisibility>('public');
  const [thumbnailUrlInput, setThumbnailUrlInput] = useState('');

  // Add-mode detailed form state (unlimited YouTube links)
  const [youtubeEntries, setYoutubeEntries] = useState<YouTubeEntryDraft[]>(() => [
    createBlankYouTubeEntry({
      category: categories[0] || 'Odia Kirtan',
      districtId: userProfile?.districtId || 'khordha',
      town:
        userProfile?.town ||
        getTownsForDistrict(userProfile?.districtId || 'khordha')[0] ||
        'Bhubaneswar',
    }),
  ]);

  // Add-mode bulk paste state (unlimited YouTube links)
  const [bulkRawText, setBulkRawText] = useState('');
  const [bulkCategory, setBulkCategory] = useState(categories[0] || 'Odia Kirtan');
  const [bulkDistrictId, setBulkDistrictId] = useState(userProfile?.districtId || 'khordha');
  const [bulkTown, setBulkTown] = useState(
    userProfile?.town ||
      getTownsForDistrict(userProfile?.districtId || 'khordha')[0] ||
      'Bhubaneswar'
  );
  const [bulkVisibility, setBulkVisibility] = useState<VideoVisibility>('public');
  const [bulkDescription, setBulkDescription] = useState('');
  const [bulkMetaCache, setBulkMetaCache] = useState<
    Record<string, { title?: string; status: 'ok' | 'embed_disabled' | 'not_found' | 'unknown' }>
  >({});
  const [bulkChecking, setBulkChecking] = useState(false);

  const [knownDuplicateIds, setKnownDuplicateIds] = useState<Set<string>>(new Set());
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [batchResults, setBatchResults] = useState<YouTubeBatchItemResult[] | null>(null);
  const [validationAttempted, setValidationAttempted] = useState(false);

  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const initializedForKeyRef = useRef<string | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  // Initialize fields only when modal opens or switches target video
  useEffect(() => {
    if (!isOpen) {
      initializedForKeyRef.current = null;
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      return;
    }

    const targetKey = editingVideo ? `edit:${editingVideo.id}` : 'create';
    if (initializedForKeyRef.current === targetKey) {
      return;
    }
    initializedForKeyRef.current = targetKey;

    setError(null);
    setSuccessMsg(null);
    setBatchProgress(null);
    setBatchResults(null);
    setValidationAttempted(false);
    setEditShowPreview(false);
    setKnownDuplicateIds(new Set());
    setBulkMetaCache({});
    setBulkChecking(false);
    setAddTab('form');

    const defaultCat = categories[0] || 'Odia Kirtan';
    const defaultDist = userProfile?.districtId || 'khordha';
    const defaultTown =
      userProfile?.town || getTownsForDistrict(defaultDist)[0] || 'Bhubaneswar';

    if (editingVideo) {
      const existingYtId =
        editingVideo.youtubeVideoId || parseYouTubeVideoId(editingVideo.videoUrl || '');
      setEditYoutubeUrl(
        existingYtId
          ? `https://www.youtube.com/watch?v=${existingYtId}`
          : editingVideo.sourceType === 'youtube'
          ? editingVideo.videoUrl || ''
          : ''
      );
      setTitle(editingVideo.title);
      setDescription(editingVideo.description || '');
      setCategory(editingVideo.category || defaultCat);
      const dId = editingVideo.districtId || defaultDist;
      setDistrictId(dId);
      setTown(editingVideo.town || getTownsForDistrict(dId)[0] || '');
      setVisibility(editingVideo.visibility === 'private' ? 'private' : 'public');
      setThumbnailUrlInput(
        editingVideo.thumbnailUrl && editingVideo.thumbnailUrl !== DEFAULT_VIDEO_THUMBNAIL
          ? editingVideo.thumbnailUrl
          : ''
      );
    } else {
      setEditYoutubeUrl('');
      setTitle('');
      setDescription('');
      setCategory(defaultCat);
      setDistrictId(defaultDist);
      setTown(defaultTown);
      setVisibility('public');
      setThumbnailUrlInput('');
      setBulkRawText('');
      setBulkCategory(defaultCat);
      setBulkDistrictId(defaultDist);
      setBulkTown(defaultTown);
      setBulkVisibility('public');
      setBulkDescription('');
      setYoutubeEntries([
        createBlankYouTubeEntry({
          category: defaultCat,
          districtId: defaultDist,
          town: defaultTown,
        }),
      ]);
    }
  }, [isOpen, editingVideo, categories, userProfile]);

  const parsedBulk = useMemo(() => parseBulkYouTubeInput(bulkRawText), [bulkRawText]);

  // Live validation for each YouTube entry in detailed form mode
  const entryValidationMap = useMemo(() => {
    const firstSeenIndexByYtId = new Map<string, number>();
    const map = new Map<
      string,
      {
        parsedId: string | null;
        urlError: string | null;
        titleError: string | null;
        thumbnailError: string | null;
      }
    >();

    youtubeEntries.forEach((entry, idx) => {
      if (entry.saveStatus === 'saved') {
        map.set(entry.entryId, {
          parsedId: parseYouTubeVideoId(entry.url),
          urlError: null,
          titleError: null,
          thumbnailError: null,
        });
        return;
      }

      const rawUrl = entry.url.trim();
      const parsedId = rawUrl ? parseYouTubeVideoId(rawUrl) : null;
      let urlError: string | null = null;

      if (!rawUrl) {
        if (validationAttempted) {
          urlError = 'Please enter a YouTube URL.';
        }
      } else if (!parsedId) {
        urlError = 'Invalid YouTube URL. Use youtube.com/watch, youtu.be, or YouTube Shorts.';
      } else if (firstSeenIndexByYtId.has(parsedId)) {
        const firstIdx = firstSeenIndexByYtId.get(parsedId)!;
        urlError = `Duplicate YouTube URL: already added in Video #${firstIdx + 1}.`;
      } else if (knownDuplicateIds.has(parsedId)) {
        urlError = 'This YouTube video is already saved in your uploads.';
      } else {
        firstSeenIndexByYtId.set(parsedId, idx);
      }

      const titleError =
        validationAttempted && !entry.title.trim() ? 'Please enter a video title.' : null;

      const thumbTrim = entry.thumbnailUrl.trim();
      const thumbnailError =
        thumbTrim && !isValidHttpsUrl(thumbTrim, MEDIA_LIMITS.maxUrlLength)
          ? 'Thumbnail URL must start with https://'
          : null;

      map.set(entry.entryId, { parsedId, urlError, titleError, thumbnailError });
    });

    return map;
  }, [youtubeEntries, knownDuplicateIds, validationAttempted]);

  const editParsedId = useMemo(
    () => (editYoutubeUrl.trim() ? parseYouTubeVideoId(editYoutubeUrl) : null),
    [editYoutubeUrl]
  );
  const editUrlError =
    editYoutubeUrl.trim() && !editParsedId
      ? 'Invalid YouTube URL. Use youtube.com/watch, youtu.be, or YouTube Shorts.'
      : null;
  const editPreviewThumb =
    thumbnailUrlInput.trim() && isValidHttpsUrl(thumbnailUrlInput.trim(), MEDIA_LIMITS.maxUrlLength)
      ? thumbnailUrlInput.trim()
      : editParsedId
      ? getYouTubeThumbnailUrl(editParsedId)
      : editingVideo?.thumbnailUrl || null;

  const presetTowns = getTownsForDistrict(districtId);
  const townsList = town && !presetTowns.includes(town) ? [town, ...presetTowns] : presetTowns;

  const bulkPresetTowns = getTownsForDistrict(bulkDistrictId);
  const bulkTownsList =
    bulkTown && !bulkPresetTowns.includes(bulkTown)
      ? [bulkTown, ...bulkPresetTowns]
      : bulkPresetTowns;

  const handleDistrictChange = (nextId: string) => {
    setDistrictId(nextId);
    const nextTowns = getTownsForDistrict(nextId);
    setTown(nextTowns[0] || '');
  };

  const handleBulkDistrictChange = (nextId: string) => {
    setBulkDistrictId(nextId);
    const nextTowns = getTownsForDistrict(nextId);
    setBulkTown(nextTowns[0] || '');
  };

  const updateYouTubeEntry = (entryId: string, patch: Partial<YouTubeEntryDraft>) => {
    setYoutubeEntries((prev) =>
      prev.map((entry) => {
        if (entry.entryId !== entryId) return entry;
        const next: YouTubeEntryDraft = {
          ...entry,
          ...patch,
          ...(entry.saveStatus === 'failed' ? { saveStatus: 'idle', saveError: undefined } : {}),
        };
        if (patch.districtId && patch.districtId !== entry.districtId) {
          const nextTowns = getTownsForDistrict(patch.districtId);
          next.town = nextTowns[0] || '';
        }
        return next;
      })
    );
  };

  const handleAddYouTubeEntry = () => {
    const last = youtubeEntries[youtubeEntries.length - 1];
    const fallbackDist = last?.districtId || userProfile?.districtId || 'khordha';
    const fallbackTown =
      last?.town || userProfile?.town || getTownsForDistrict(fallbackDist)[0] || 'Bhubaneswar';
    setYoutubeEntries((prev) => [
      ...prev,
      createBlankYouTubeEntry({
        category: last?.category || categories[0] || 'Odia Kirtan',
        districtId: fallbackDist,
        town: fallbackTown,
        visibility: last?.visibility || 'public',
      }),
    ]);
    setError(null);
  };

  const handleRemoveYouTubeEntry = (entryId: string) => {
    setYoutubeEntries((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((e) => e.entryId !== entryId);
    });
    setError(null);
  };

  const handleCheckSingleEntryInfo = async (entryId: string, ytId: string) => {
    updateYouTubeEntry(entryId, { checkingInfo: true });
    const info = await fetchYouTubeOEmbedInfo(ytId);
    setYoutubeEntries((prev) =>
      prev.map((entry) => {
        if (entry.entryId !== entryId) return entry;
        return {
          ...entry,
          checkingInfo: false,
          embedStatus: info.status,
          title:
            !entry.title.trim() && info.title
              ? info.title.slice(0, MEDIA_LIMITS.maxTitleLength)
              : entry.title,
        };
      })
    );
  };

  const handleCheckBulkLinks = async () => {
    const candidates = parsedBulk.valid.filter((item) => !bulkMetaCache[item.youtubeVideoId]);
    if (candidates.length === 0) return;

    setBulkChecking(true);
    setError(null);
    const CONCURRENCY = 5;
    for (let i = 0; i < candidates.length; i += CONCURRENCY) {
      const slice = candidates.slice(i, i + CONCURRENCY);
      const fetched = await Promise.all(
        slice.map(async (item) => ({
          id: item.youtubeVideoId,
          info: await fetchYouTubeOEmbedInfo(item.youtubeVideoId),
        }))
      );
      setBulkMetaCache((prev) => {
        const next = { ...prev };
        fetched.forEach(({ id, info }) => {
          next[id] = { title: info.title, status: info.status };
        });
        return next;
      });
    }
    setBulkChecking(false);
  };

  const unsavedYouTubeEntries = youtubeEntries.filter((e) => e.saveStatus !== 'saved');
  const savedYouTubeCount = youtubeEntries.filter((e) => e.saveStatus === 'saved').length;

  const bulkWarningCount = useMemo(
    () =>
      parsedBulk.valid.filter((item) => {
        const status = bulkMetaCache[item.youtubeVideoId]?.status;
        return status === 'embed_disabled' || status === 'not_found';
      }).length,
    [parsedBulk.valid, bulkMetaCache]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !userProfile) {
      setError('Please sign in to add or edit YouTube videos.');
      return;
    }

    setError(null);
    setSuccessMsg(null);

    // EDIT EXISTING VIDEO (metadata + optional/updated YouTube URL)
    if (isEditing && editingVideo) {
      if (!title.trim()) {
        setError('Please enter a video title.');
        return;
      }
      const trimmedUrl = editYoutubeUrl.trim();
      if (trimmedUrl && !parseYouTubeVideoId(trimmedUrl)) {
        setError(
          'Invalid YouTube URL. Please use a valid youtube.com/watch, youtu.be, or YouTube Shorts link.'
        );
        return;
      }
      if (!trimmedUrl && editingVideo.sourceType === 'youtube') {
        setError('Please enter a valid YouTube URL.');
        return;
      }
      const trimmedThumb = thumbnailUrlInput.trim();
      if (trimmedThumb && !isValidHttpsUrl(trimmedThumb, MEDIA_LIMITS.maxUrlLength)) {
        setError('Thumbnail URL must start with https://');
        return;
      }

      setIsBusy(true);
      try {
        const oldYtId =
          editingVideo.youtubeVideoId || parseYouTubeVideoId(editingVideo.videoUrl || '');
        const newYtId = trimmedUrl ? parseYouTubeVideoId(trimmedUrl) : null;
        const isOldAutoThumb =
          Boolean(oldYtId) && trimmedThumb.includes(`img.youtube.com/vi/${oldYtId}/`);
        const nextThumb =
          newYtId && oldYtId && newYtId !== oldYtId && (!trimmedThumb || isOldAutoThumb)
            ? getYouTubeThumbnailUrl(newYtId)
            : trimmedThumb ||
              (newYtId
                ? getYouTubeThumbnailUrl(newYtId)
                : editingVideo.thumbnailUrl || DEFAULT_VIDEO_THUMBNAIL);

        await updateVideoMetadata(editingVideo.id, {
          title,
          description,
          category,
          districtId,
          town: town || townsList[0] || '',
          thumbnailUrl: nextThumb,
          visibility,
          youtubeUrl: trimmedUrl || undefined,
        });
        setSuccessMsg('YouTube video updated in Firestore.');
        onSaved();
        closeTimerRef.current = setTimeout(() => {
          closeTimerRef.current = null;
          onClose();
        }, 700);
      } catch (err: unknown) {
        setError(getFriendlyFirestoreError(err, 'Failed to update video details.'));
      } finally {
        setIsBusy(false);
      }
      return;
    }

    // BULK PASTE MODE (unlimited links, saved in safe Firestore writeBatch chunks)
    if (addTab === 'bulk') {
      if (parsedBulk.valid.length === 0) {
        setError('Please paste at least one valid YouTube URL.');
        return;
      }

      setIsBusy(true);
      setBatchResults(null);
      setBatchProgress({ done: 0, total: parsedBulk.valid.length });

      try {
        const candidateIds = parsedBulk.valid.map((v) => v.youtubeVideoId);
        const dupes = await findExistingYouTubeIdsForUser(currentUser.uid, candidateIds);
        setKnownDuplicateIds((prev) => new Set([...prev, ...dupes]));

        const batchItems: YouTubeBatchItemInput[] = parsedBulk.valid.map((item) => {
          const cachedTitle = bulkMetaCache[item.youtubeVideoId]?.title;
          const resolvedTitle =
            item.customTitle ||
            cachedTitle ||
            `YouTube Video (${item.youtubeVideoId})`;
          return {
            entryId: `bulk_${item.youtubeVideoId}`,
            url: item.url,
            title: resolvedTitle.slice(0, MEDIA_LIMITS.maxTitleLength),
            description: bulkDescription,
            category: bulkCategory,
            districtId: bulkDistrictId,
            town: bulkTown || bulkTownsList[0] || '',
            visibility: bulkVisibility,
          };
        });

        const results = await createYouTubeVideosBatch({
          ownerId: currentUser.uid,
          ownerName: userProfile.displayName || currentUser.displayName || 'COATC Member',
          ownerPhotoURL: userProfile.photoURL,
          isAdmin,
          items: batchItems,
          onProgress: (done, total) => setBatchProgress({ done, total }),
        });

        setBatchResults(results);
        const savedList = results.filter((r) => r.status === 'saved');
        const failedList = results.filter((r) => r.status === 'failed');

        if (savedList.length > 0) {
          onSaved(savedList[0]?.video);
        }

        if (failedList.length === 0) {
          setSuccessMsg(
            isAdmin
              ? `${savedList.length} YouTube ${savedList.length === 1 ? 'video' : 'videos'} published and approved!`
              : `${savedList.length} YouTube ${savedList.length === 1 ? 'video' : 'videos'} saved to My Uploads! Public videos stay pending until admin approval.`
          );
          setBulkRawText('');
          closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null;
            onClose();
          }, 1200);
        } else {
          setError(
            `${savedList.length} saved, ${failedList.length} skipped or failed. Review the results below.`
          );
        }
      } catch (err: unknown) {
        setError(getFriendlyFirestoreError(err, 'Failed to save pasted YouTube videos.'));
      } finally {
        setIsBusy(false);
        setBatchProgress(null);
      }
      return;
    }

    // DETAILED FORM MODE (unlimited YouTube video entries saved separately in Firestore)
    setValidationAttempted(true);
    const pending = youtubeEntries.filter((entry) => entry.saveStatus !== 'saved');
    if (pending.length === 0) {
      onClose();
      return;
    }

    const seenBatchIds = new Set<string>();
    const localErrors = new Map<string, string>();
    pending.forEach((entry) => {
      const rawUrl = entry.url.trim();
      const parsedId = rawUrl ? parseYouTubeVideoId(rawUrl) : null;
      if (!rawUrl) {
        localErrors.set(entry.entryId, 'Please enter a YouTube URL.');
      } else if (!parsedId) {
        localErrors.set(
          entry.entryId,
          'Invalid YouTube URL. Use youtube.com/watch, youtu.be, or YouTube Shorts.'
        );
      } else if (seenBatchIds.has(parsedId)) {
        localErrors.set(entry.entryId, 'Duplicate YouTube URL in this submission.');
      } else if (knownDuplicateIds.has(parsedId)) {
        localErrors.set(entry.entryId, 'This YouTube video is already in your uploads.');
      } else if (!entry.title.trim()) {
        localErrors.set(entry.entryId, 'Please enter a video title.');
      } else if (
        entry.thumbnailUrl.trim() &&
        !isValidHttpsUrl(entry.thumbnailUrl.trim(), MEDIA_LIMITS.maxUrlLength)
      ) {
        localErrors.set(entry.entryId, 'Optional thumbnail URL must start with https://');
      } else {
        seenBatchIds.add(parsedId);
      }
    });

    if (localErrors.size === pending.length) {
      setYoutubeEntries((prev) =>
        prev.map((entry) =>
          localErrors.has(entry.entryId)
            ? { ...entry, saveStatus: 'failed', saveError: localErrors.get(entry.entryId) }
            : entry
        )
      );
      setError(
        pending.length === 1
          ? localErrors.values().next().value || 'Please fix the error below before publishing.'
          : `Please fix the errors in ${localErrors.size} video entries before publishing.`
      );
      return;
    }

    setIsBusy(true);
    setBatchResults(null);
    setBatchProgress({ done: 0, total: pending.length });
    setYoutubeEntries((prev) =>
      prev.map((entry) =>
        entry.saveStatus === 'saved'
          ? entry
          : { ...entry, saveStatus: 'saving', saveError: undefined }
      )
    );

    try {
      const results = await createYouTubeVideosBatch({
        ownerId: currentUser.uid,
        ownerName: userProfile.displayName || currentUser.displayName || 'COATC Member',
        ownerPhotoURL: userProfile.photoURL,
        isAdmin,
        items: pending.map((entry) => ({
          entryId: entry.entryId,
          url: entry.url,
          title: entry.title,
          description: entry.description,
          category: entry.category,
          districtId: entry.districtId,
          town: entry.town,
          thumbnailUrl: entry.thumbnailUrl,
          visibility: entry.visibility,
        })),
        onProgress: (done, total, lastResult) => {
          setBatchProgress({ done, total });
          setYoutubeEntries((prev) =>
            prev.map((entry) =>
              entry.entryId === lastResult.entryId
                ? {
                    ...entry,
                    saveStatus: lastResult.status === 'saved' ? 'saved' : 'failed',
                    saveError: lastResult.error,
                  }
                : entry
            )
          );
          if (lastResult.status === 'saved' && lastResult.youtubeVideoId) {
            setKnownDuplicateIds((prev) => {
              const next = new Set(prev);
              next.add(lastResult.youtubeVideoId!);
              return next;
            });
          }
        },
      });

      setBatchResults(results);
      const savedList = results.filter((r) => r.status === 'saved');
      const failedList = results.filter((r) => r.status === 'failed');

      if (savedList.length > 0) {
        onSaved(savedList[0]?.video);
      }

      if (failedList.length === 0) {
        setSuccessMsg(
          isAdmin
            ? `${savedList.length} YouTube ${savedList.length === 1 ? 'video' : 'videos'} published and approved!`
            : `${savedList.length} YouTube ${savedList.length === 1 ? 'video' : 'videos'} saved to My Uploads! Public videos stay pending until admin approval.`
        );
        closeTimerRef.current = setTimeout(() => {
          closeTimerRef.current = null;
          onClose();
        }, 1100);
      } else {
        setError(
          `${savedList.length} saved, ${failedList.length} failed. Review the per-video errors below and fix or remove failed entries.`
        );
      }
    } catch (err: unknown) {
      setError(getFriendlyFirestoreError(err, 'Failed to save YouTube videos.'));
      setYoutubeEntries((prev) =>
        prev.map((entry) =>
          entry.saveStatus === 'saving'
            ? { ...entry, saveStatus: 'failed', saveError: 'Batch interrupted before saving.' }
            : entry
        )
      );
    } finally {
      setIsBusy(false);
      setBatchProgress(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit YouTube Video' : 'Add YouTube Videos'}
      maxWidth={isEditing ? 'lg' : 'xl'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Feedback Banners */}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Batch Results Summary */}
        {!isEditing && batchResults && batchResults.length > 0 && (
          <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-1.5 text-xs">
            <p className="font-bold text-stone-900">Submission Results ({batchResults.length})</p>
            <ul className="space-y-1 max-h-40 overflow-y-auto pr-1">
              {batchResults.map((res, idx) => (
                <li
                  key={`${res.entryId}_${idx}`}
                  className={`flex items-start gap-2 text-[11px] ${
                    res.status === 'saved' ? 'text-emerald-800' : 'text-red-700'
                  }`}
                >
                  {res.status === 'saved' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <span>
                    <strong>
                      {idx + 1}. {res.title}:
                    </strong>{' '}
                    {res.status === 'saved' ? 'Saved to Firestore' : res.error}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ADD MODE: Individual / Unlimited Form OR Bulk Paste */}
        {!isEditing ? (
          <div className="space-y-3">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-100 rounded-xl">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setAddTab('form');
                  setError(null);
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  addTab === 'form'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Youtube className="w-3.5 h-3.5 text-red-600" />
                <span>Individual / Form</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setAddTab('bulk');
                  setError(null);
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  addTab === 'bulk'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <ListPlus className="w-3.5 h-3.5 text-amber-600" />
                <span>Bulk Paste Links</span>
              </button>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-stone-700 bg-stone-50 border border-stone-200/80 rounded-xl p-2.5">
              <Youtube className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>
                Add YouTube links individually or in large batches — <strong>no fixed app limit</strong>. Metadata and YouTube IDs are stored in Firestore only (no Firebase Storage).
              </span>
            </div>

            {addTab === 'bulk' ? (
              /* BULK PASTE TAB */
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Paste YouTube URLs (one per line, or `URL | Custom Title`) *
                  </label>
                  <textarea
                    rows={6}
                    disabled={isBusy}
                    value={bulkRawText}
                    onChange={(e) => setBulkRawText(e.target.value)}
                    placeholder={`https://www.youtube.com/watch?v=VIDEO_ID_1 | Puri Rath Yatra Live\nhttps://youtu.be/VIDEO_ID_2\nhttps://youtube.com/shorts/VIDEO_ID_3`}
                    className="w-full text-xs p-3 border border-stone-200 rounded-xl font-mono outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400"
                  />
                </div>

                {/* Live Parsed Summary */}
                {bulkRawText.trim().length > 0 && (
                  <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-2 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3 tabular-nums">
                        <span className="text-emerald-700 font-bold">
                          {parsedBulk.valid.length} valid unique
                        </span>
                        {parsedBulk.duplicates.length > 0 && (
                          <span className="text-amber-700 font-semibold">
                            {parsedBulk.duplicates.length} duplicate skipped
                          </span>
                        )}
                        {parsedBulk.invalid.length > 0 && (
                          <span className="text-red-600 font-semibold">
                            {parsedBulk.invalid.length} invalid
                          </span>
                        )}
                        {bulkWarningCount > 0 && (
                          <span className="text-amber-800 font-semibold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {bulkWarningCount} embed warning(s)
                          </span>
                        )}
                      </div>

                      {parsedBulk.valid.length > 0 && (
                        <button
                          type="button"
                          disabled={bulkChecking || isBusy}
                          onClick={handleCheckBulkLinks}
                          className="min-h-[30px] px-2.5 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {bulkChecking ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>Checking...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3 h-3 text-amber-600" />
                              <span>Fetch Titles & Check Embeds</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {parsedBulk.invalid.length > 0 && (
                      <ul className="text-red-700 space-y-0.5 max-h-24 overflow-y-auto pr-1">
                        {parsedBulk.invalid.map((inv, i) => (
                          <li key={`${inv.lineNumber}_${i}`} className="truncate">
                            Line {inv.lineNumber}: {inv.reason} ({inv.rawLine})
                          </li>
                        ))}
                      </ul>
                    )}

                    {bulkWarningCount > 0 && (
                      <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                        Some videos may have embedding disabled or be private on YouTube. They can still be saved and will display a <strong>Watch on YouTube</strong> fallback inside COATC.
                      </p>
                    )}

                    {parsedBulk.valid.length > 0 && (
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1 border-t border-stone-200 pt-2">
                        {parsedBulk.valid.map((item) => {
                          const meta = bulkMetaCache[item.youtubeVideoId];
                          const displayTitle =
                            item.customTitle || meta?.title || `YouTube Video (${item.youtubeVideoId})`;
                          return (
                            <div
                              key={item.youtubeVideoId}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="truncate text-stone-800">
                                <strong className="font-mono text-stone-500">
                                  {item.youtubeVideoId}
                                </strong>{' '}
                                — {displayTitle}
                              </span>
                              {meta?.status === 'embed_disabled' && (
                                <span className="text-amber-700 font-bold shrink-0">
                                  No Embed
                                </span>
                              )}
                              {meta?.status === 'not_found' && (
                                <span className="text-red-600 font-bold shrink-0">
                                  Unavailable
                                </span>
                              )}
                              {meta?.status === 'ok' && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Shared Defaults for Bulk Save */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Category for All *
                    </label>
                    <select
                      disabled={isBusy}
                      value={bulkCategory}
                      onChange={(e) => setBulkCategory(e.target.value)}
                      className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Visibility for All *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setBulkVisibility('public')}
                        className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
                          bulkVisibility === 'public'
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-stone-200 text-stone-600'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Public</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setBulkVisibility('private')}
                        className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
                          bulkVisibility === 'private'
                            ? 'border-stone-800 bg-stone-900 text-white'
                            : 'border-stone-200 text-stone-600'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Private</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      District for All *
                    </label>
                    <select
                      disabled={isBusy}
                      value={bulkDistrictId}
                      onChange={(e) => handleBulkDistrictChange(e.target.value)}
                      className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                    >
                      {ODISHA_DISTRICTS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Town / City for All *
                    </label>
                    <select
                      disabled={isBusy}
                      value={
                        bulkTownsList.includes(bulkTown) ? bulkTown : bulkTownsList[0] || ''
                      }
                      onChange={(e) => setBulkTown(e.target.value)}
                      className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                    >
                      {bulkTownsList.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Shared Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    disabled={isBusy}
                    maxLength={MEDIA_LIMITS.maxDescriptionLength}
                    value={bulkDescription}
                    onChange={(e) => setBulkDescription(e.target.value)}
                    placeholder="Optional note applied to all pasted videos..."
                    className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>
            ) : (
              /* DETAILED FORM TAB (UNLIMITED ENTRIES) */
              <>
                <div className="space-y-4">
                  {youtubeEntries.map((entry, idx) => {
                    const validation = entryValidationMap.get(entry.entryId);
                    const parsedId = validation?.parsedId || null;
                    const entryPresetTowns = getTownsForDistrict(entry.districtId);
                    const entryTowns =
                      entry.town && !entryPresetTowns.includes(entry.town)
                        ? [entry.town, ...entryPresetTowns]
                        : entryPresetTowns;
                    const entrySaved = entry.saveStatus === 'saved';
                    const entryFailed = entry.saveStatus === 'failed';
                    const previewThumb =
                      entry.thumbnailUrl.trim() &&
                      isValidHttpsUrl(entry.thumbnailUrl.trim(), MEDIA_LIMITS.maxUrlLength)
                        ? entry.thumbnailUrl.trim()
                        : parsedId
                        ? getYouTubeThumbnailUrl(parsedId)
                        : null;

                    return (
                      <div
                        key={entry.entryId}
                        className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 transition-colors ${
                          entrySaved
                            ? 'border-emerald-300 bg-emerald-50/40'
                            : entryFailed || validation?.urlError || validation?.titleError
                            ? 'border-red-300 bg-red-50/20'
                            : 'border-stone-200 bg-white'
                        }`}
                      >
                        {/* Card Header */}
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-100">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-900 text-white text-[10px] font-bold">
                              <Youtube className="w-3 h-3 text-red-400" />
                              Video #{idx + 1}
                            </span>
                            {entrySaved && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="w-3 h-3" />
                                Saved
                              </span>
                            )}
                            {entry.saveStatus === 'saving' && (
                              <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                                Saving...
                              </span>
                            )}
                            {!entrySaved && parsedId && !validation?.urlError && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3" />
                                ID: {parsedId}
                              </span>
                            )}
                          </div>

                          {youtubeEntries.length > 1 && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRemoveYouTubeEntry(entry.entryId)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                              aria-label={`Remove video ${idx + 1}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>

                        {/* Per-card save failure banner */}
                        {entryFailed && entry.saveError && (
                          <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-[11px] text-red-700 flex items-start gap-2">
                            <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                            <span>{entry.saveError}</span>
                          </div>
                        )}

                        {/* Embed restriction warning */}
                        {(entry.embedStatus === 'embed_disabled' ||
                          entry.embedStatus === 'not_found') && (
                          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              {entry.embedStatus === 'embed_disabled'
                                ? 'The owner disabled embedding on YouTube. You can still save it and COATC will show a "Watch on YouTube" button.'
                                : 'YouTube reported this video as private or unavailable.'}
                            </span>
                          </div>
                        )}

                        {/* YouTube URL */}
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="block text-xs font-semibold text-stone-700">
                              YouTube URL (Watch, youtu.be, or Shorts) *
                            </label>
                            {parsedId && !validation?.urlError && !entrySaved && (
                              <button
                                type="button"
                                disabled={entry.checkingInfo || isBusy}
                                onClick={() => handleCheckSingleEntryInfo(entry.entryId, parsedId)}
                                className="text-[11px] font-semibold text-amber-700 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                {entry.checkingInfo ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    <span>Checking...</span>
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="w-3 h-3" />
                                    <span>Auto-fill Title</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            disabled={isBusy || entrySaved}
                            value={entry.url}
                            onChange={(e) =>
                              updateYouTubeEntry(entry.entryId, {
                                url: e.target.value,
                                embedStatus: undefined,
                              })
                            }
                            placeholder="https://www.youtube.com/watch?v=... or https://youtube.com/shorts/..."
                            className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 ${
                              validation?.urlError
                                ? 'border-red-400 focus:ring-red-500/20'
                                : 'border-stone-200 focus:ring-amber-500/20'
                            }`}
                          />
                          {validation?.urlError && (
                            <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              <span>{validation.urlError}</span>
                            </p>
                          )}
                        </div>

                        {/* Live YouTube Preview using YouTubeEmbedPlayer (catches embed errors) */}
                        {parsedId && previewThumb && !validation?.urlError && (
                          <div className="rounded-xl border border-stone-200 overflow-hidden bg-stone-950">
                            {entry.showPreview ? (
                              <YouTubeEmbedPlayer
                                videoId={parsedId}
                                title={entry.title || `YouTube preview ${idx + 1}`}
                              />
                            ) : (
                              <div className="flex items-center gap-3 p-2 bg-stone-50">
                                <img
                                  src={previewThumb}
                                  alt={entry.title || `Video ${idx + 1} thumbnail`}
                                  referrerPolicy="no-referrer"
                                  className="w-24 h-14 rounded-lg object-cover bg-stone-200 shrink-0"
                                />
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <p className="text-xs font-bold text-stone-900 truncate">
                                    {entry.title.trim() || 'Ready to preview'}
                                  </p>
                                  <p className="text-[10px] text-stone-500 truncate">
                                    ID: {parsedId}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateYouTubeEntry(entry.entryId, { showPreview: true })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Test Embed</span>
                                </button>
                              </div>
                            )}
                            {entry.showPreview && (
                              <div className="px-2.5 py-1.5 bg-stone-900 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateYouTubeEntry(entry.entryId, { showPreview: false })
                                  }
                                  className="text-[11px] text-stone-200 hover:text-white flex items-center gap-1 font-semibold"
                                >
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span>Hide Preview</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Title */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-semibold text-stone-700">
                              Video Title *
                            </label>
                            <span className="text-[10px] text-stone-400 tabular-nums">
                              {entry.title.length}/{MEDIA_LIMITS.maxTitleLength}
                            </span>
                          </div>
                          <input
                            type="text"
                            disabled={isBusy || entrySaved}
                            maxLength={MEDIA_LIMITS.maxTitleLength}
                            value={entry.title}
                            onChange={(e) =>
                              updateYouTubeEntry(entry.entryId, { title: e.target.value })
                            }
                            placeholder="e.g. Puri Rath Yatra Sankirtan Live"
                            className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 ${
                              validation?.titleError
                                ? 'border-red-400 focus:ring-red-500/20'
                                : 'border-stone-200 focus:ring-amber-500/20'
                            }`}
                          />
                          {validation?.titleError && (
                            <p className="text-[11px] text-red-600 mt-1">{validation.titleError}</p>
                          )}
                        </div>

                        {/* Category & Visibility */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                              Category *
                            </label>
                            <select
                              disabled={isBusy || entrySaved}
                              value={entry.category}
                              onChange={(e) =>
                                updateYouTubeEntry(entry.entryId, { category: e.target.value })
                              }
                              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                            >
                              {categories.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                              Visibility *
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={isBusy || entrySaved}
                                onClick={() =>
                                  updateYouTubeEntry(entry.entryId, { visibility: 'public' })
                                }
                                className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
                                  entry.visibility === 'public'
                                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                                    : 'border-stone-200 text-stone-600'
                                }`}
                              >
                                <Globe className="w-3.5 h-3.5" />
                                <span>Public</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy || entrySaved}
                                onClick={() =>
                                  updateYouTubeEntry(entry.entryId, { visibility: 'private' })
                                }
                                className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
                                  entry.visibility === 'private'
                                    ? 'border-stone-800 bg-stone-900 text-white'
                                    : 'border-stone-200 text-stone-600'
                                }`}
                              >
                                <Lock className="w-3.5 h-3.5" />
                                <span>Private</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* District & Town */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                              District (All 30 Odisha Districts) *
                            </label>
                            <select
                              disabled={isBusy || entrySaved}
                              value={entry.districtId}
                              onChange={(e) =>
                                updateYouTubeEntry(entry.entryId, { districtId: e.target.value })
                              }
                              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                            >
                              {ODISHA_DISTRICTS.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                              Town / City *
                            </label>
                            <select
                              disabled={isBusy || entrySaved}
                              value={
                                entryTowns.includes(entry.town) ? entry.town : entryTowns[0] || ''
                              }
                              onChange={(e) =>
                                updateYouTubeEntry(entry.entryId, { town: e.target.value })
                              }
                              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                            >
                              {entryTowns.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Optional Thumbnail */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1.5">
                            <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                            <span>Thumbnail URL (Optional — auto-filled from YouTube)</span>
                          </label>
                          <input
                            type="url"
                            disabled={isBusy || entrySaved}
                            maxLength={MEDIA_LIMITS.maxUrlLength}
                            value={entry.thumbnailUrl}
                            onChange={(e) =>
                              updateYouTubeEntry(entry.entryId, { thumbnailUrl: e.target.value })
                            }
                            placeholder="https://example.com/custom-thumbnail.jpg"
                            className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 ${
                              validation?.thumbnailError
                                ? 'border-red-400 focus:ring-red-500/20'
                                : 'border-stone-200 focus:ring-amber-500/20'
                            }`}
                          />
                          {validation?.thumbnailError && (
                            <p className="text-[11px] text-red-600 mt-1">
                              {validation.thumbnailError}
                            </p>
                          )}
                        </div>

                        {/* Description */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-semibold text-stone-700">
                              Description (Optional)
                            </label>
                            <span className="text-[10px] text-stone-400 tabular-nums">
                              {entry.description.length}/{MEDIA_LIMITS.maxDescriptionLength}
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            disabled={isBusy || entrySaved}
                            maxLength={MEDIA_LIMITS.maxDescriptionLength}
                            value={entry.description}
                            onChange={(e) =>
                              updateYouTubeEntry(entry.entryId, { description: e.target.value })
                            }
                            placeholder="Performance details, troupe members, or song credits..."
                            className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add Another Video Button — Unlimited */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleAddYouTubeEntry}
                  className="w-full py-2.5 px-4 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50/50 hover:bg-amber-50 text-amber-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Another Video ({youtubeEntries.length} in queue)</span>
                </button>
              </>
            )}

            {/* Batch Save Progress */}
            {isBusy && batchProgress && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-amber-900 tabular-nums">
                  <span>
                    Saving {batchProgress.done} of {batchProgress.total} videos...
                  </span>
                  <span>
                    {batchProgress.total > 0
                      ? Math.round((batchProgress.done / batchProgress.total) * 100)
                      : 0}
                    %
                  </span>
                </div>
                <div className="w-full h-2.5 bg-amber-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-600 transition-all duration-200"
                    style={{
                      width: `${
                        batchProgress.total > 0
                          ? Math.round((batchProgress.done / batchProgress.total) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          /* EDIT MODE: Update YouTube Link + Metadata */
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1.5">
                <Youtube className="w-3.5 h-3.5 text-red-600" />
                <span>YouTube URL (Watch, youtu.be, or Shorts) *</span>
              </label>
              <input
                type="text"
                disabled={isBusy}
                value={editYoutubeUrl}
                onChange={(e) => setEditYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://youtube.com/shorts/..."
                className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 ${
                  editUrlError
                    ? 'border-red-400 focus:ring-red-500/20'
                    : 'border-stone-200 focus:ring-amber-500/20'
                }`}
              />
              {editUrlError ? (
                <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{editUrlError}</span>
                </p>
              ) : editParsedId ? (
                <p className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>Valid YouTube ID: {editParsedId}</span>
                </p>
              ) : null}
            </div>

            {editParsedId && editPreviewThumb && !editUrlError && (
              <div className="rounded-xl border border-stone-200 overflow-hidden bg-stone-950">
                {editShowPreview ? (
                  <YouTubeEmbedPlayer videoId={editParsedId} title={title || 'YouTube preview'} />
                ) : (
                  <div className="flex items-center gap-3 p-2 bg-stone-50">
                    <img
                      src={editPreviewThumb}
                      alt={title || 'Video thumbnail'}
                      referrerPolicy="no-referrer"
                      className="w-24 h-14 rounded-lg object-cover bg-stone-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-bold text-stone-900 truncate">
                        {title.trim() || 'Ready to preview'}
                      </p>
                      <p className="text-[10px] text-stone-500 truncate">ID: {editParsedId}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditShowPreview(true)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Test Embed</span>
                    </button>
                  </div>
                )}
                {editShowPreview && (
                  <div className="px-2.5 py-1.5 bg-stone-900 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setEditShowPreview(false)}
                      className="text-[11px] text-stone-200 hover:text-white flex items-center gap-1 font-semibold"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide Preview</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Title */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-stone-700">Video Title *</label>
                <span className="text-[10px] text-stone-400 tabular-nums">
                  {title.length}/{MEDIA_LIMITS.maxTitleLength}
                </span>
              </div>
              <input
                type="text"
                required
                disabled={isBusy}
                maxLength={MEDIA_LIMITS.maxTitleLength}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Puri Rath Yatra Sankirtan Live"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            {/* Category & Visibility */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Category *</label>
                <select
                  disabled={isBusy}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Visibility *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setVisibility('public')}
                    className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
                      visibility === 'public'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-stone-200 text-stone-600'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Public</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setVisibility('private')}
                    className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
                      visibility === 'private'
                        ? 'border-stone-800 bg-stone-900 text-white'
                        : 'border-stone-200 text-stone-600'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Private</span>
                  </button>
                </div>
              </div>
            </div>

            {/* District & Town */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  District (All 30 Odisha Districts) *
                </label>
                <select
                  disabled={isBusy}
                  value={districtId}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                >
                  {ODISHA_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Town / City *
                </label>
                <select
                  disabled={isBusy}
                  value={townsList.includes(town) ? town : townsList[0] || ''}
                  onChange={(e) => setTown(e.target.value)}
                  className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
                >
                  {townsList.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Custom Thumbnail */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                <span>Thumbnail URL (Optional — auto-filled from YouTube)</span>
              </label>
              <input
                type="url"
                disabled={isBusy}
                maxLength={MEDIA_LIMITS.maxUrlLength}
                value={thumbnailUrlInput}
                onChange={(e) => setThumbnailUrlInput(e.target.value)}
                placeholder="https://example.com/custom-thumbnail.jpg"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            {/* Description */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-stone-700">
                  Description (Optional)
                </label>
                <span className="text-[10px] text-stone-400 tabular-nums">
                  {description.length}/{MEDIA_LIMITS.maxDescriptionLength}
                </span>
              </div>
              <textarea
                rows={3}
                disabled={isBusy}
                maxLength={MEDIA_LIMITS.maxDescriptionLength}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share performance details, troupe members, or song credits..."
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>
        )}

        {/* Moderation Notice */}
        {!isEditing && !isAdmin && (
          <p className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200/80 rounded-xl p-2.5">
            New YouTube videos start as <strong>Pending Review</strong> until approved by an admin. You can view and edit all your links anytime in <strong>My Uploads</strong>.
          </p>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-stone-100">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {savedYouTubeCount > 0 && unsavedYouTubeEntries.length > 0 ? 'Close' : 'Cancel'}
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isBusy} className="font-bold">
            {isBusy
              ? batchProgress
                ? `Saving ${batchProgress.done}/${batchProgress.total}...`
                : 'Saving...'
              : isEditing
              ? 'Save Changes'
              : addTab === 'bulk'
              ? parsedBulk.valid.length > 1
                ? `Publish ${parsedBulk.valid.length} Videos`
                : 'Publish Video'
              : unsavedYouTubeEntries.length === 0
              ? 'Done'
              : savedYouTubeCount > 0
              ? `Retry Failed (${unsavedYouTubeEntries.length})`
              : unsavedYouTubeEntries.length > 1
              ? `Publish ${unsavedYouTubeEntries.length} Videos`
              : 'Publish Video'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default VideoUploadModal;

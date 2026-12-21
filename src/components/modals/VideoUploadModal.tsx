import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  Youtube,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  X,
  Image as ImageIcon,
  Lock,
  Globe,
  Link as LinkIcon,
  Film,
  Plus,
  Trash2,
  Play,
  EyeOff,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { useAuth } from '../../context/AuthContext';
import { ODISHA_DISTRICTS, getTownsForDistrict } from '../../config/districts';
import {
  DEFAULT_VIDEO_THUMBNAIL,
  MEDIA_LIMITS,
  formatFileSize,
  getYouTubeThumbnailUrl,
  isValidHttpsUrl,
  parseYouTubeVideoId,
  validateThumbnailFile,
  validateVideoFile,
} from '../../config/media';
import { StorageAvailability, getFriendlyFirestoreError } from '../../services/firebase';
import {
  UploadHandle,
  YouTubeBatchItemResult,
  createVideoRecord,
  createYouTubeVideosBatch,
  deleteStorageFileSafe,
  extractYouTubeIds,
  fetchUserVideos,
  updateVideoMetadata,
  uploadThumbnailFileToStorage,
  uploadVideoFileToStorage,
} from '../../services/videoService';
import { VideoContent, VideoSourceType, VideoVisibility } from '../../types';

interface VideoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: string[];
  storageStatus: StorageAvailability;
  editingVideo?: VideoContent | null;
  onSaved: (video?: VideoContent) => void;
}

type UploadMode = 'mp4_upload' | 'youtube' | 'external_url';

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
  storageStatus,
  editingVideo,
  onSaved,
}) => {
  const { currentUser, userProfile, isAdmin } = useAuth();
  const isEditing = Boolean(editingVideo);

  const [uploadMode, setUploadMode] = useState<UploadMode>('youtube');

  // Single-video state (Edit mode, Gallery MP4, Direct MP4 URL)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Odia Kirtan');
  const [districtId, setDistrictId] = useState(userProfile?.districtId || 'khordha');
  const [town, setTown] = useState(
    userProfile?.town || getTownsForDistrict(userProfile?.districtId || 'khordha')[0] || 'Bhubaneswar'
  );
  const [visibility, setVisibility] = useState<VideoVisibility>('public');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [thumbnailUrlInput, setThumbnailUrlInput] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);

  // Multi-YouTube batch state (1 to 10 YouTube videos)
  const [youtubeEntries, setYoutubeEntries] = useState<YouTubeEntryDraft[]>(() => [
    createBlankYouTubeEntry({
      category: categories[0] || 'Odia Kirtan',
      districtId: userProfile?.districtId || 'khordha',
      town: userProfile?.town || getTownsForDistrict(userProfile?.districtId || 'khordha')[0] || 'Bhubaneswar',
    }),
  ]);
  const [existingYouTubeIds, setExistingYouTubeIds] = useState<Set<string>>(new Set());
  const [existingVideoCount, setExistingVideoCount] = useState<number>(0);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [batchResults, setBatchResults] = useState<YouTubeBatchItemResult[] | null>(null);
  const [validationAttempted, setValidationAttempted] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const videoUploadHandleRef = useRef<UploadHandle | null>(null);
  const thumbUploadHandleRef = useRef<UploadHandle | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const thumbInputRef = useRef<HTMLInputElement | null>(null);
  const initializedForKeyRef = useRef<string | null>(null);
  const userPickedModeRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  // Initialize form fields ONLY when the modal opens or switches to a different target video.
  // Prevents wiping user input when storageStatus or userProfile refreshes while open.
  useEffect(() => {
    if (!isOpen) {
      initializedForKeyRef.current = null;
      userPickedModeRef.current = false;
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
    userPickedModeRef.current = false;

    setError(null);
    setSuccessMsg(null);
    setUploadProgress(0);
    setBatchProgress(null);
    setBatchResults(null);
    setValidationAttempted(false);
    setVideoFile(null);
    setThumbnailFile(null);
    if (videoInputRef.current) videoInputRef.current.value = '';
    if (thumbInputRef.current) thumbInputRef.current.value = '';

    const defaultCat = categories[0] || 'Odia Kirtan';
    const defaultDist = userProfile?.districtId || 'khordha';
    const defaultTown = userProfile?.town || getTownsForDistrict(defaultDist)[0] || 'Bhubaneswar';

    if (editingVideo) {
      setTitle(editingVideo.title);
      setDescription(editingVideo.description || '');
      setCategory(editingVideo.category || defaultCat);
      const dId = editingVideo.districtId || defaultDist;
      setDistrictId(dId);
      setTown(editingVideo.town || getTownsForDistrict(dId)[0] || '');
      setVisibility(editingVideo.visibility === 'private' ? 'private' : 'public');
      setThumbnailUrlInput(editingVideo.thumbnailUrl || '');
      setVideoUrlInput(editingVideo.videoUrl || '');
    } else {
      setTitle('');
      setDescription('');
      setCategory(defaultCat);
      setDistrictId(defaultDist);
      setTown(defaultTown);
      setVisibility('public');
      setVideoUrlInput('');
      setThumbnailUrlInput('');
      setYoutubeEntries([
        createBlankYouTubeEntry({
          category: defaultCat,
          districtId: defaultDist,
          town: defaultTown,
        }),
      ]);
      // Default to MP4 gallery upload only when Storage is actually available; otherwise YouTube (free plan safe).
      setUploadMode(storageStatus === 'available' ? 'mp4_upload' : 'youtube');
    }
  }, [isOpen, editingVideo, categories, userProfile, storageStatus]);

  // If Storage finishes checking while the modal is open and the user has not chosen a tab yet,
  // gently update the default upload mode without touching any form inputs.
  useEffect(() => {
    if (!isOpen || isEditing || userPickedModeRef.current || isBusy) return;
    const hasYouTubeInput = youtubeEntries.some((entry) => entry.url.trim() || entry.title.trim());
    if (videoFile || videoUrlInput.trim() || hasYouTubeInput) return;
    if (storageStatus === 'available') {
      setUploadMode('mp4_upload');
    } else if (storageStatus === 'not_provisioned') {
      setUploadMode('youtube');
    }
  }, [isOpen, isEditing, storageStatus, isBusy, videoFile, videoUrlInput, youtubeEntries]);

  // Load current user's existing YouTube video IDs once when modal opens (1 bounded read)
  // so duplicate warnings appear immediately as users paste URLs.
  useEffect(() => {
    let cancelled = false;
    if (!isOpen || isEditing || !currentUser) return;
    fetchUserVideos(currentUser.uid)
      .then((videos) => {
        if (cancelled) return;
        setExistingVideoCount(videos.length);
        setExistingYouTubeIds(extractYouTubeIds(videos));
      })
      .catch(() => {
        // Non-blocking: submit-time validation still checks Firestore directly.
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isEditing, currentUser]);

  // Compute live validation errors for every YouTube entry independently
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
      } else if (existingYouTubeIds.has(parsedId)) {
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
  }, [youtubeEntries, existingYouTubeIds, validationAttempted]);

  const presetTowns = getTownsForDistrict(districtId);
  const townsList = town && !presetTowns.includes(town) ? [town, ...presetTowns] : presetTowns;

  const handleDistrictChange = (nextId: string) => {
    setDistrictId(nextId);
    const nextTowns = getTownsForDistrict(nextId);
    setTown(nextTowns[0] || '');
  };

  const updateYouTubeEntry = (entryId: string, patch: Partial<YouTubeEntryDraft>) => {
    setYoutubeEntries((prev) =>
      prev.map((entry) => {
        if (entry.entryId !== entryId) return entry;
        const next: YouTubeEntryDraft = {
          ...entry,
          ...patch,
          // Reset failed state cleanly once user edits the entry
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
    if (youtubeEntries.length >= MEDIA_LIMITS.maxYouTubeBatchSize) return;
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

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setVideoFile(null);
      return;
    }
    const validationErr = validateVideoFile(file);
    if (validationErr) {
      setError(validationErr);
      setVideoFile(null);
      if (videoInputRef.current) videoInputRef.current.value = '';
      return;
    }
    setVideoFile(file);
  };

  const handleThumbnailFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setThumbnailFile(null);
      return;
    }
    const validationErr = validateThumbnailFile(file);
    if (validationErr) {
      setError(validationErr);
      setThumbnailFile(null);
      if (thumbInputRef.current) thumbInputRef.current.value = '';
      return;
    }
    setThumbnailFile(file);
  };

  const handleCancelUpload = () => {
    videoUploadHandleRef.current?.cancel();
    thumbUploadHandleRef.current?.cancel();
    videoUploadHandleRef.current = null;
    thumbUploadHandleRef.current = null;
    setIsBusy(false);
    setUploadProgress(0);
    setError('Upload cancelled. No video was published.');
  };

  const handleClose = () => {
    if (isBusy && uploadMode === 'mp4_upload') {
      handleCancelUpload();
    }
    onClose();
  };

  const unsavedYouTubeEntries = youtubeEntries.filter((e) => e.saveStatus !== 'saved');
  const savedYouTubeCount = youtubeEntries.filter((e) => e.saveStatus === 'saved').length;
  const remainingAccountSlots = isAdmin
    ? MEDIA_LIMITS.maxYouTubeBatchSize
    : Math.max(0, MEDIA_LIMITS.maxVideosPerUser - existingVideoCount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !userProfile) {
      setError('Please sign in to upload or edit videos.');
      return;
    }

    setError(null);
    setSuccessMsg(null);

    // BATCH YOUTUBE SUBMISSION (1 to 10 YouTube videos)
    if (!isEditing && uploadMode === 'youtube') {
      setValidationAttempted(true);
      const pending = youtubeEntries.filter((entry) => entry.saveStatus !== 'saved');
      if (pending.length === 0) {
        onClose();
        return;
      }

      // Check local validation across all pending entries first so users get instant per-video errors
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
        } else if (existingYouTubeIds.has(parsedId)) {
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
              setExistingYouTubeIds((prev) => {
                const next = new Set(prev);
                next.add(lastResult.youtubeVideoId!);
                return next;
              });
              setExistingVideoCount((c) => c + 1);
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
              ? `${savedList.length} ${savedList.length === 1 ? 'video' : 'videos'} published and approved!`
              : `${savedList.length} ${savedList.length === 1 ? 'video' : 'videos'} saved to My Uploads! Public videos stay pending until admin approval.`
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
      return;
    }

    // SINGLE VIDEO (Edit mode, Gallery MP4, or Direct MP4 URL)
    if (!title.trim()) {
      setError('Please enter a video title.');
      return;
    }

    setIsBusy(true);
    let storagePath: string | undefined;
    let thumbnailStoragePath: string | undefined;

    try {
      // EDIT EXISTING VIDEO METADATA
      if (editingVideo) {
        await updateVideoMetadata(editingVideo.id, {
          title,
          description,
          category,
          districtId,
          town: town || townsList[0] || '',
          thumbnailUrl: thumbnailUrlInput.trim() || editingVideo.thumbnailUrl || DEFAULT_VIDEO_THUMBNAIL,
          visibility,
        });
        setSuccessMsg('Video details updated in Firestore.');
        onSaved();
        closeTimerRef.current = setTimeout(() => {
          closeTimerRef.current = null;
          onClose();
        }, 700);
        return;
      }

      // NEW SINGLE VIDEO (Gallery MP4 or Direct MP4 URL)
      let finalVideoUrl = '';
      let finalThumbnailUrl = thumbnailUrlInput.trim();
      let fileSize = 0;
      const sourceType: VideoSourceType = 'original';

      if (uploadMode === 'mp4_upload') {
        if (storageStatus === 'not_provisioned') {
          throw new Error(
            'Firebase Storage is not initialized on this project (404 Not Found). Cannot upload MP4 directly without enabling Storage. Please use the YouTube Link or External MP4 URL option instead.'
          );
        }
        if (!videoFile) {
          throw new Error('Please select an MP4 video from your mobile gallery first.');
        }
        const vErr = validateVideoFile(videoFile);
        if (vErr) throw new Error(vErr);

        if (thumbnailFile) {
          const tErr = validateThumbnailFile(thumbnailFile);
          if (tErr) throw new Error(tErr);
        }

        // Check per-user video limit BEFORE uploading up to 20 MB over mobile data
        if (!isAdmin) {
          const existing = await fetchUserVideos(currentUser.uid);
          if (existing.length >= MEDIA_LIMITS.maxVideosPerUser) {
            throw new Error(
              `You have reached the free-plan limit of ${MEDIA_LIMITS.maxVideosPerUser} videos per account. Delete an older video before uploading a new one.`
            );
          }
        }

        fileSize = videoFile.size;

        // Upload MP4 to Firebase Storage with progress + cancel support
        const videoHandle = uploadVideoFileToStorage(videoFile, currentUser.uid, (pct) => {
          setUploadProgress(pct);
        });
        videoUploadHandleRef.current = videoHandle;
        const videoResult = await videoHandle.promise;
        videoUploadHandleRef.current = null;
        finalVideoUrl = videoResult.downloadUrl;
        storagePath = videoResult.storagePath;

        // Optional thumbnail upload to Firebase Storage
        if (thumbnailFile) {
          const thumbHandle = uploadThumbnailFileToStorage(thumbnailFile, currentUser.uid);
          thumbUploadHandleRef.current = thumbHandle;
          const thumbResult = await thumbHandle.promise;
          thumbUploadHandleRef.current = null;
          finalThumbnailUrl = thumbResult.downloadUrl;
          thumbnailStoragePath = thumbResult.storagePath;
        }
      } else {
        // External HTTPS MP4 URL
        if (!isValidHttpsUrl(videoUrlInput, MEDIA_LIMITS.maxUrlLength)) {
          throw new Error('Please enter a valid direct HTTPS video URL (starting with https://).');
        }
        finalVideoUrl = videoUrlInput.trim();
      }

      if (finalThumbnailUrl && !isValidHttpsUrl(finalThumbnailUrl, MEDIA_LIMITS.maxUrlLength)) {
        throw new Error('Thumbnail URL must start with https://');
      }

      const savedVideo = await createVideoRecord({
        ownerId: currentUser.uid,
        ownerName: userProfile.displayName || currentUser.displayName || 'COATC Member',
        ownerPhotoURL: userProfile.photoURL,
        title,
        description,
        category,
        districtId,
        town: town || townsList[0] || '',
        sourceType,
        videoUrl: finalVideoUrl,
        thumbnailUrl: finalThumbnailUrl || DEFAULT_VIDEO_THUMBNAIL,
        storagePath,
        thumbnailStoragePath,
        fileSize,
        visibility,
        isAdmin,
      });

      setSuccessMsg(
        isAdmin
          ? 'Video published and approved!'
          : visibility === 'private'
          ? 'Private video saved to your account.'
          : 'Video saved! It is pending admin approval before appearing in the public feed.'
      );
      onSaved(savedVideo);
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        onClose();
      }, 900);
    } catch (err: unknown) {
      // Clean up any Storage files uploaded during this failed/cancelled attempt
      if (storagePath || thumbnailStoragePath) {
        await Promise.all([
          deleteStorageFileSafe(storagePath),
          deleteStorageFileSafe(thumbnailStoragePath),
        ]);
      }
      setError(getFriendlyFirestoreError(err, 'Failed to save video.'));
    } finally {
      setIsBusy(false);
      videoUploadHandleRef.current = null;
      thumbUploadHandleRef.current = null;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? 'Edit Video Details' : 'Upload or Publish Video'}
      maxWidth={uploadMode === 'youtube' && !isEditing ? 'xl' : 'lg'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Source Selector (only when creating) */}
        {!isEditing && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-stone-700">
              Choose Upload Method
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  userPickedModeRef.current = true;
                  setUploadMode('mp4_upload');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  uploadMode === 'mp4_upload'
                    ? 'border-amber-600 bg-amber-50 ring-1 ring-amber-600'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-stone-900">
                  <Upload className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Gallery MP4</span>
                </div>
                <span className="text-[10px] text-stone-500 block mt-1">
                  Max {MEDIA_LIMITS.maxVideoSizeMB} MB • Needs free Storage
                </span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  userPickedModeRef.current = true;
                  setUploadMode('youtube');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  uploadMode === 'youtube'
                    ? 'border-red-500 bg-red-50/70 ring-1 ring-red-500'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-stone-900">
                  <Youtube className="w-4 h-4 text-red-600 shrink-0" />
                  <span>YouTube Links</span>
                </div>
                <span className="text-[10px] text-emerald-700 font-semibold block mt-1">
                  Up to {MEDIA_LIMITS.maxYouTubeBatchSize} links • ₹0 Free
                </span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  userPickedModeRef.current = true;
                  setUploadMode('external_url');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  uploadMode === 'external_url'
                    ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-stone-900">
                  <LinkIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Direct MP4 URL</span>
                </div>
                <span className="text-[10px] text-stone-500 block mt-1">
                  External HTTPS link
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Storage Unavailable Honest Warning */}
        {!isEditing && uploadMode === 'mp4_upload' && storageStatus === 'not_provisioned' && (
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Firebase Storage is Not Enabled Yet (404 Not Found)</p>
              <p className="text-[11px] leading-relaxed text-amber-800">
                Direct MP4 uploads require an active Firebase Storage bucket. COATC has not upgraded billing or activated any paid plan. To publish for free right now, switch to <strong>YouTube Links</strong> or <strong>Direct MP4 URL</strong>.
              </p>
            </div>
          </div>
        )}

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

        {/* Batch Results Summary (when multiple YouTube videos were submitted) */}
        {!isEditing && uploadMode === 'youtube' && batchResults && batchResults.length > 0 && (
          <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-1.5 text-xs">
            <p className="font-bold text-stone-900">Submission Results</p>
            <ul className="space-y-1 max-h-40 overflow-y-auto pr-1">
              {batchResults.map((res, idx) => (
                <li
                  key={res.entryId}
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

        {/* MULTI-YOUTUBE LINKS SECTION (1 to 10 links per submission) */}
        {!isEditing && uploadMode === 'youtube' ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-stone-600 bg-stone-50 border border-stone-200/80 rounded-xl p-2.5">
              <span>
                Add <strong>1 to {MEDIA_LIMITS.maxYouTubeBatchSize}</strong> YouTube links (watch, youtu.be, or Shorts). Each video is saved separately in Firestore.
              </span>
              {!isAdmin && (
                <span className="font-bold text-stone-800 shrink-0">
                  Account slots left: {remainingAccountSlots}/{MEDIA_LIMITS.maxVideosPerUser}
                </span>
              )}
            </div>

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
                            Valid YouTube ID: {parsedId}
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

                    {/* YouTube URL */}
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        YouTube URL (Watch, youtu.be, or Shorts) *
                      </label>
                      <input
                        type="text"
                        disabled={isBusy || entrySaved}
                        value={entry.url}
                        onChange={(e) => updateYouTubeEntry(entry.entryId, { url: e.target.value })}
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

                    {/* Live YouTube Preview */}
                    {parsedId && previewThumb && !validation?.urlError && (
                      <div className="rounded-xl border border-stone-200 overflow-hidden bg-stone-950">
                        {entry.showPreview ? (
                          <div className="aspect-video w-full">
                            <iframe
                              src={`https://www.youtube.com/embed/${parsedId}?rel=0`}
                              title={entry.title || `YouTube preview ${idx + 1}`}
                              className="w-full h-full border-0"
                              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 p-2 bg-stone-50">
                            <img
                              src={previewThumb}
                              alt={entry.title || `Video ${idx + 1} thumbnail`}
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
                              onClick={() => updateYouTubeEntry(entry.entryId, { showPreview: true })}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>Preview</span>
                            </button>
                          </div>
                        )}
                        {entry.showPreview && (
                          <div className="px-2.5 py-1.5 bg-stone-900 flex justify-end">
                            <button
                              type="button"
                              onClick={() => updateYouTubeEntry(entry.entryId, { showPreview: false })}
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
                        <span className="text-[10px] text-stone-400">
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
                          value={entryTowns.includes(entry.town) ? entry.town : entryTowns[0] || ''}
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
                        <p className="text-[11px] text-red-600 mt-1">{validation.thumbnailError}</p>
                      )}
                    </div>

                    {/* Description */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-stone-700">
                          Description (Optional)
                        </label>
                        <span className="text-[10px] text-stone-400">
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

            {/* Add Another Video Button */}
            <button
              type="button"
              disabled={isBusy || youtubeEntries.length >= MEDIA_LIMITS.maxYouTubeBatchSize}
              onClick={handleAddYouTubeEntry}
              className="w-full py-2.5 px-4 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50/50 hover:bg-amber-50 text-amber-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              <span>
                Add Another Video ({youtubeEntries.length}/{MEDIA_LIMITS.maxYouTubeBatchSize})
              </span>
            </button>

            {/* Batch Save Progress */}
            {isBusy && batchProgress && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-amber-900">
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
          /* SINGLE VIDEO FORM (Edit Mode, Gallery MP4, Direct MP4 URL) */
          <div className="space-y-4">
            {/* MP4 File Picker (Mobile Gallery Compatible) */}
            {!isEditing && uploadMode === 'mp4_upload' && (
              <div className="p-4 border-2 border-dashed border-stone-300 rounded-2xl bg-stone-50 text-center space-y-2">
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4"
                  onChange={handleVideoFileChange}
                  disabled={isBusy}
                  className="hidden"
                  id="coatc-mp4-input"
                />
                <Film className="w-8 h-8 text-amber-600 mx-auto" />
                <label
                  htmlFor="coatc-mp4-input"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{videoFile ? 'Change MP4 Video' : 'Choose MP4 from Gallery'}</span>
                </label>
                <p className="text-[11px] text-stone-500">
                  {videoFile
                    ? `${videoFile.name} (${formatFileSize(videoFile.size)})`
                    : `MP4 format only • Max ${MEDIA_LIMITS.maxVideoSizeMB} MB • Up to ${MEDIA_LIMITS.maxVideosPerUser} videos per account`}
                </p>
              </div>
            )}

            {/* External MP4 URL Input */}
            {!isEditing && uploadMode === 'external_url' && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Direct HTTPS MP4 Video URL *
                </label>
                <input
                  type="text"
                  required
                  disabled={isBusy}
                  value={videoUrlInput}
                  onChange={(e) => setVideoUrlInput(e.target.value)}
                  placeholder="https://example.com/performance.mp4"
                  className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            )}

            {/* Title */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-stone-700">Video Title *</label>
                <span className="text-[10px] text-stone-400">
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

            {/* District & Town (All 30 Odisha Districts) */}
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

            {/* Thumbnail (URL or Image File when Storage is available) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  Thumbnail (Optional HTTPS URL
                  {!isEditing && uploadMode === 'mp4_upload' ? ' or JPG/PNG/WebP' : ''})
                </span>
              </label>
              <input
                type="url"
                disabled={isBusy}
                maxLength={MEDIA_LIMITS.maxUrlLength}
                value={thumbnailUrlInput}
                onChange={(e) => setThumbnailUrlInput(e.target.value)}
                placeholder="https://example.com/thumbnail.jpg"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
              {!isEditing && uploadMode === 'mp4_upload' && storageStatus === 'available' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    ref={thumbInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleThumbnailFileChange}
                    disabled={isBusy}
                    className="hidden"
                    id="coatc-thumb-input"
                  />
                  <label
                    htmlFor="coatc-thumb-input"
                    className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-semibold cursor-pointer"
                  >
                    {thumbnailFile
                      ? `Selected: ${thumbnailFile.name}`
                      : `Upload Thumbnail (max ${MEDIA_LIMITS.maxThumbnailSizeMB} MB)`}
                  </label>
                  {thumbnailFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setThumbnailFile(null);
                        if (thumbInputRef.current) thumbInputRef.current.value = '';
                      }}
                      className="text-[11px] text-rose-600 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Description */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-stone-700">
                  Description (Optional)
                </label>
                <span className="text-[10px] text-stone-400">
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

            {/* Upload Progress Bar & Cancel */}
            {isBusy && uploadMode === 'mp4_upload' && !isEditing && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                  <span>Uploading MP4 video...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2.5 bg-amber-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-600 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="text-[11px] font-bold text-rose-700 hover:underline flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel Upload</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Spark Free Plan Moderation Notice */}
        {!isEditing && !isAdmin && (
          <p className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200/80 rounded-xl p-2.5">
            New videos start as <strong>Pending Review</strong> until approved by an admin. Only public & approved videos appear in the main feed. You can manage all your uploads in <strong>My Uploads</strong>.
          </p>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-stone-100">
          <Button type="button" variant="outline" size="sm" onClick={handleClose}>
            {isBusy && uploadMode === 'mp4_upload'
              ? 'Cancel Upload'
              : savedYouTubeCount > 0 && unsavedYouTubeEntries.length > 0
              ? 'Close'
              : 'Cancel'}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={
              isBusy ||
              (!isEditing && uploadMode === 'mp4_upload' && storageStatus === 'not_provisioned')
            }
            className="font-bold"
          >
            {isBusy
              ? uploadMode === 'mp4_upload' && !isEditing
                ? `Uploading ${uploadProgress}%...`
                : uploadMode === 'youtube' && batchProgress
                ? `Saving ${batchProgress.done}/${batchProgress.total}...`
                : 'Saving...'
              : isEditing
              ? 'Save Changes'
              : uploadMode === 'mp4_upload'
              ? 'Upload Video'
              : uploadMode === 'youtube'
              ? unsavedYouTubeEntries.length === 0
                ? 'Done'
                : savedYouTubeCount > 0
                ? `Retry Failed (${unsavedYouTubeEntries.length})`
                : unsavedYouTubeEntries.length > 1
                ? `Publish ${unsavedYouTubeEntries.length} Videos`
                : 'Publish Video'
              : 'Publish Video'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default VideoUploadModal;

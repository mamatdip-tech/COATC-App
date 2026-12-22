import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ExternalLink, RotateCcw, Youtube } from 'lucide-react';
import { getCanonicalYouTubeUrl, getYouTubeEmbedUrl } from '../../config/media';

interface YouTubePlayerInstance {
  destroy: () => void;
}

interface YouTubeApiNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YouTubePlayerInstance;
  PlayerState?: {
    PLAYING?: number;
  };
}

declare global {
  interface Window {
    YT?: YouTubeApiNamespace;
    onYouTubeIframeAPIReady?: () => void;
    __coatcYtApiPromise?: Promise<YouTubeApiNamespace>;
  }
}

function loadYouTubeIframeApi(): Promise<YouTubeApiNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (window.__coatcYtApiPromise) {
    return window.__coatcYtApiPromise;
  }

  window.__coatcYtApiPromise = new Promise<YouTubeApiNamespace>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      reject(new Error('YouTube IFrame API load timeout'));
    }, 4500);

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (typeof prevCallback === 'function') {
        try {
          prevCallback();
        } catch {
          // ignore previous listener errors
        }
      }
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube API did not expose Player'));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        window.__coatcYtApiPromise = undefined;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }
  });

  return window.__coatcYtApiPromise;
}

function getYouTubeErrorMessage(code: number): {
  title: string;
  description: string;
  canRetry: boolean;
} {
  if (code === 101 || code === 150) {
    return {
      title: 'Embedding Disabled by Owner',
      description:
        'This video owner restricted playback outside YouTube. You can still watch it directly on YouTube.',
      canRetry: false,
    };
  }
  if (code === 100) {
    return {
      title: 'Video Unavailable',
      description: 'This YouTube video may have been removed or set to private.',
      canRetry: false,
    };
  }
  if (code === 2) {
    return {
      title: 'Invalid YouTube Link',
      description: 'The YouTube video ID appears invalid. Please verify or update this link.',
      canRetry: false,
    };
  }
  return {
    title: 'Playback Error',
    description: 'YouTube could not play this video inside the embedded player.',
    canRetry: true,
  };
}

export interface YouTubeEmbedPlayerProps {
  videoId: string;
  title: string;
  autoplay?: boolean;
  onPlayStart?: () => void;
  className?: string;
}

export const YouTubeEmbedPlayer: React.FC<YouTubeEmbedPlayerProps> = ({
  videoId,
  title,
  autoplay = false,
  onPlayStart,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const onPlayStartRef = useRef(onPlayStart);
  const reportedPlayRef = useRef(false);

  const [embedErrorCode, setEmbedErrorCode] = useState<number | null>(null);
  const [usePlainIframeFallback, setUsePlainIframeFallback] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    onPlayStartRef.current = onPlayStart;
  }, [onPlayStart]);

  useEffect(() => {
    let cancelled = false;
    setEmbedErrorCode(null);
    setUsePlainIframeFallback(false);
    reportedPlayRef.current = false;

    const cleanupPlayer = () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore destroy errors on detached nodes
        }
        playerRef.current = null;
      }
      if (hostRef.current) {
        hostRef.current.innerHTML = '';
      }
    };

    cleanupPlayer();

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;
        // Create a fresh inner mount element so YT.Player never removes React's tracked container node
        const mountEl = document.createElement('div');
        mountEl.className = 'w-full h-full';
        hostRef.current.appendChild(mountEl);

        const origin =
          typeof window !== 'undefined' && window.location.origin.startsWith('http')
            ? window.location.origin
            : undefined;

        const playerVars: Record<string, string | number> = {
          rel: 0,
          playsinline: 1,
          controls: 1,
          modestbranding: 1,
          autoplay: autoplay ? 1 : 0,
        };
        if (origin) {
          playerVars.origin = origin;
        }

        playerRef.current = new YT.Player(mountEl, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars,
          events: {
            onStateChange: (event) => {
              const playingState = YT.PlayerState?.PLAYING ?? 1;
              if (event.data === playingState && !reportedPlayRef.current) {
                reportedPlayRef.current = true;
                onPlayStartRef.current?.();
              }
            },
            onError: (event) => {
              if (!cancelled) {
                setEmbedErrorCode(typeof event.data === 'number' ? event.data : 5);
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setUsePlainIframeFallback(true);
        }
      });

    return () => {
      cancelled = true;
      cleanupPlayer();
    };
  }, [videoId, autoplay, retryToken]);

  const watchUrl = getCanonicalYouTubeUrl(videoId);

  if (embedErrorCode !== null) {
    const info = getYouTubeErrorMessage(embedErrorCode);
    return (
      <div
        className={`relative aspect-video w-full bg-stone-950 rounded-xl overflow-hidden flex flex-col items-center justify-center p-5 text-center text-stone-100 ${className}`}
      >
        <div className="w-11 h-11 rounded-full bg-red-600/20 border border-red-500/40 flex items-center justify-center mb-2.5">
          {embedErrorCode === 101 || embedErrorCode === 150 ? (
            <Youtube className="w-5 h-5 text-red-400" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-400" />
          )}
        </div>
        <p className="text-xs sm:text-sm font-bold text-white">{info.title}</p>
        <p className="text-[11px] text-stone-300 max-w-sm mt-1 leading-relaxed">
          {info.description}
        </p>
        <div className="flex items-center justify-center gap-2 mt-3.5 flex-wrap">
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="min-h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Watch on YouTube</span>
          </a>
          {info.canRetry && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRetryToken((n) => n + 1);
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (usePlainIframeFallback) {
    return (
      <div className={`relative aspect-video w-full bg-black overflow-hidden ${className}`}>
        <iframe
          key={`${videoId}-${retryToken}`}
          src={getYouTubeEmbedUrl(videoId, { autoplay })}
          title={title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      aria-label={title}
      className={`relative aspect-video w-full bg-black overflow-hidden [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:border-0 ${className}`}
    />
  );
};

export default YouTubeEmbedPlayer;

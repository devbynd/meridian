"use client";

import React, { useEffect, useMemo, useState } from "react";

interface PostModalProps {
  videoContext?: { clientId: string; platform: string };
  post: any;
  pageData: any;
  isOpen: boolean;
  onClose: () => void;
}

function facebookVideoId(targetId?: string, permalink?: string) {
  if (targetId && /^\d+$/.test(targetId)) return targetId;
  return permalink?.match(/\/(?:reel|videos)\/(\d+)(?:[/?#]|$)|[?&]v=(\d+)(?:[&#]|$)/)?.slice(1).find(Boolean);
}

function PostVideo({ source, poster, permalink, refreshedSource }: { source?: string; poster?: string; permalink?: string; refreshedSource?: string }) {
  const [attempt, setAttempt] = useState(0);
  const playbackUrl = [source, refreshedSource].filter(Boolean)[attempt];
  if (playbackUrl) {
    return <video key={playbackUrl} src={playbackUrl} poster={poster !== source ? poster : undefined} controls playsInline preload="metadata"
      onError={() => setAttempt(attempt + 1)} className="max-w-full max-h-[75vh] w-auto h-auto object-contain" />;
  }
  if (permalink && /^https:\/\/(?:[\w-]+\.)*facebook\.com\//i.test(permalink)) {
    return <a className="p-4 text-sm text-action" href={permalink} target="_blank" rel="noopener noreferrer">Watch on Facebook ↗</a>;
  }
  if (permalink && /^https:\/\/(?:www\.)?instagram\.com\//i.test(permalink)) {
    return <a className="p-4 text-sm text-action" href={permalink} target="_blank" rel="noopener noreferrer">Watch on Instagram ↗</a>;
  }
  return <p className="p-4 text-sm text-muted">No playable video is available for this post.</p>;
}

export default function PostModal({ post, pageData, isOpen, onClose, videoContext }: PostModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchEndX, setTouchEndX] = useState<number | null>(null);
  const attachment = post?.attachments?.data?.[0];
  const subattachments = attachment?.subattachments?.data || [];

  const mediaItems = useMemo(() => {
    if (subattachments.length > 0) {
      return subattachments
        .map((item: any) => ({
          type: item?.type || item?.media_type || "photo",
          url: item?.media?.image?.src || item?.media?.source || null,
          video: item?.media?.source || null,
          facebookId: facebookVideoId(item?.target?.id, item?.url),
          permalink: item?.url || post?.permalink_url,
        }))
        .filter((item: any) => item.url || item.permalink);
    }

    return [
      {
        type: attachment?.type || attachment?.media_type || post?.media_type || "photo",
        url: attachment?.media?.image?.src || post?.thumbnail_url || post?.picture || attachment?.media?.source || post?.media_url || null,
        video: attachment?.media?.source || (post?.media_type === "VIDEO" ? post?.media_url : null) || null,
        facebookId: facebookVideoId(attachment?.target?.id, attachment?.url) || facebookVideoId(undefined, post?.permalink_url),
        permalink: post?.permalink_url || attachment?.url,
      },
    ].filter((item: any) => item.url || item.permalink);
  }, [attachment, subattachments, post]);

  const currentMedia = mediaItems[currentIndex];
  const videoId = videoContext?.platform === "facebook" ? currentMedia?.facebookId : subattachments.length === 0 ? post?.id : undefined;
  const refreshedSource = videoContext && videoId
    ? `/api/meta/page?${new URLSearchParams({ ...videoContext, videoId })}`
    : undefined;

  // Real counts from the API
  const totalReactions = post?.reactions?.summary?.total_count || 0;
  const commentsCount = post?.comments?.summary?.total_count || 0;
  const sharesCount = post?.shares?.count || 0;

  const goPrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? mediaItems.length - 1 : prev - 1));
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev === mediaItems.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchEndX(null);
    setTouchStartX(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEndX(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStartX === null || touchEndX === null) return;

    const distance = touchStartX - touchEndX;
    const minSwipeDistance = 50;

    if (distance > minSwipeDistance) {
      goNext();
    } else if (distance < -minSwipeDistance) {
      goPrev();
    }
  };

  const mediaType = String(currentMedia?.type || "").toLowerCase();
  const isVideo = mediaType.includes("video") || mediaType.includes("reel");
  useEffect(() => {
    if (isOpen) setCurrentIndex(0);
  }, [isOpen, post?.id]);

  if (!isOpen || !post) return null;

  return (
    <div className="fixed inset-0 bg-veil flex items-center justify-center z-50 p-4">
      <div className="bg-tile rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-tile px-4 py-3 border-b border-edge flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <img
              src={pageData?.picture?.data?.url || "https://via.placeholder.com/40"}
              alt={pageData?.name}
              className="w-10 h-10 rounded-full object-cover"
            />
            <div>
              <p className="text-sm font-semibold text-ink">{pageData?.name}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-muted hover:text-ink p-2"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          <div className="text-sm text-ink leading-relaxed whitespace-pre-wrap mb-4">
            {post.message}
          </div>

          {/* Carousel */}
          {currentMedia && (currentMedia.url || isVideo) && (
            <div className="mb-4">
              <div
                className="relative bg-sunken rounded-lg overflow-hidden flex items-center justify-center"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              >
                {isVideo ? (
                  <PostVideo key={`${post.id}:${currentIndex}:${currentMedia.video}`}
                    refreshedSource={refreshedSource}
                    source={currentMedia.video} poster={currentMedia.url} permalink={currentMedia.permalink} />
                ) : (
                  <img
                    src={currentMedia.url}
                    alt={`Post media ${currentIndex + 1}`}
                    className="max-w-full max-h-[75vh] w-auto h-auto object-contain"
                  />
                )}

                {mediaItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={goPrev}
                      className="absolute left-3 top-1/2 -translate-y-1/2 bg-media text-on-media w-10 h-10 rounded-full flex items-center justify-center hover:bg-media/85"
                    >
                      ‹
                    </button>

                    <button
                      type="button"
                      onClick={goNext}
                      className="absolute right-3 top-1/2 -translate-y-1/2 bg-media text-on-media w-10 h-10 rounded-full flex items-center justify-center hover:bg-media/85"
                    >
                      ›
                    </button>

                    <div className="absolute top-3 right-3 bg-media text-on-media text-xs px-2 py-1 rounded-full">
                      {currentIndex + 1} / {mediaItems.length}
                    </div>
                  </>
                )}
              </div>

              {mediaItems.length > 1 && (
                <div className="flex items-center justify-center gap-2 mt-3">
                  {mediaItems.map((_: any, index: number) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setCurrentIndex(index)}
                      className={`w-2.5 h-2.5 rounded-full transition ${
                        currentIndex === index ? "bg-action" : "bg-sunken"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Reactions */}
          <div className="px-3 py-3 border-t border-edge border-b flex items-center justify-between text-xs text-muted mb-4">
            <div className="flex items-center gap-1">
              <div className="flex items-center">
                {["👍", "❤️", "😂"].map((emoji, idx) => (
                  <div
                    key={idx}
                    className="w-6 h-6 rounded-full bg-sunken flex items-center justify-center -mr-2 border-2 border-tile text-sm"
                  >
                    {emoji}
                  </div>
                ))}
              </div>
              <span className="ml-2">{totalReactions.toLocaleString()}</span>
            </div>

            <div className="flex gap-3 text-muted">
              <span>{commentsCount.toLocaleString()} comment{commentsCount === 1 ? "" : "s"}</span>
              <span>{sharesCount.toLocaleString()} share{sharesCount === 1 ? "" : "s"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

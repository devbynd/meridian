"use client";

import React, { useMemo, useState } from "react";

interface PostModalProps {
  post: any;
  pageData: any;
  isOpen: boolean;
  onClose: () => void;
}

export default function PostModal({ post, pageData, isOpen, onClose }: PostModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchEndX, setTouchEndX] = useState<number | null>(null);

  if (!isOpen) return null;

  const attachment = post.attachments?.data?.[0];
  const subattachments = attachment?.subattachments?.data || [];

  const mediaItems = useMemo(() => {
    if (subattachments.length > 0) {
      return subattachments
        .map((item: any) => ({
          type: item?.type || "photo",
          url: item?.media?.image?.src || item?.media?.source || null,
          video: item?.media?.source || null,
        }))
        .filter((item: any) => item.url);
    }

    return [
      {
        type: attachment?.type || "photo",
        url: attachment?.media?.image?.src || attachment?.media?.source || post.picture || null,
        video: attachment?.media?.source || null,
      },
    ].filter((item: any) => item.url);
  }, [attachment, subattachments, post.picture]);

  const currentMedia = mediaItems[currentIndex];

  // Real counts from the API
  const totalReactions = post.reactions?.summary?.total_count || 0;
  const commentsCount = post.comments?.summary?.total_count || 0;
  const sharesCount = post.shares?.count || 0;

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

  const isVideo = currentMedia?.type?.includes("video");
  React.useEffect(() => {
    if (isOpen) setCurrentIndex(0);
  }, [isOpen, post?.id]);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white px-4 py-3 border-b border-gray-100 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <img
              src={pageData?.picture?.data?.url || "https://via.placeholder.com/40"}
              alt={pageData?.name}
              className="w-10 h-10 rounded-full object-cover"
            />
            <div>
              <p className="text-sm font-semibold text-gray-900">{pageData?.name}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-2"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap mb-4">
            {post.message}
          </div>

          {/* Carousel */}
          {currentMedia?.url && (
            <div className="mb-4">
              <div
                className="relative bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              >
                {isVideo ? (
                  <video
                    src={currentMedia.video || currentMedia.url}
                    controls
                    className="max-w-full max-h-[75vh] w-auto h-auto object-contain"
                  />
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
                      className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/50 text-white w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/70"
                    >
                      ‹
                    </button>

                    <button
                      type="button"
                      onClick={goNext}
                      className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/50 text-white w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/70"
                    >
                      ›
                    </button>

                    <div className="absolute top-3 right-3 bg-black/60 text-white text-xs px-2 py-1 rounded-full">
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
                        currentIndex === index ? "bg-gray-800" : "bg-gray-300"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Reactions */}
          <div className="px-3 py-3 border-t border-gray-100 border-b flex items-center justify-between text-xs text-gray-600 mb-4">
            <div className="flex items-center gap-1">
              <div className="flex items-center">
                {["👍", "❤️", "😂"].map((emoji, idx) => (
                  <div
                    key={idx}
                    className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center -mr-2 border-2 border-white text-sm"
                  >
                    {emoji}
                  </div>
                ))}
              </div>
              <span className="ml-2">{totalReactions.toLocaleString()}</span>
            </div>

            <div className="flex gap-3 text-gray-600">
              <span>{commentsCount.toLocaleString()} comment{commentsCount === 1 ? "" : "s"}</span>
              <span>{sharesCount.toLocaleString()} share{sharesCount === 1 ? "" : "s"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
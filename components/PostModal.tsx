"use client";

import React from "react";

interface PostModalProps {
  post: any;
  pageData: any;
  isOpen: boolean;
  onClose: () => void;
}

export default function PostModal({ post, pageData, isOpen, onClose }: PostModalProps) {
  if (!isOpen) return null;

  const attachment = post.attachments?.data?.[0];
  const mediaUrl = attachment?.media?.image?.src || attachment?.media?.source || post.picture;
  const isVideo = attachment?.type?.includes("video") || false;

  const reactions = [
    { emoji: "👍", label: "Like", count: 124 },
    { emoji: "❤️", label: "Love", count: 45 },
    { emoji: "😂", label: "Haha", count: 12 },
  ];

  const totalReactions = reactions.reduce((sum, r) => sum + r.count, 0);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="sticky top-0 bg-white px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={pageData?.picture?.data?.url || "https://via.placeholder.com/40"}
              alt={pageData?.name}
              className="w-10 h-10 rounded-full object-cover"
            />
            <div>
              <p className="text-sm font-semibold text-gray-900">{pageData?.name}</p>
              <p className="text-xs text-gray-500">22h</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-2"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4">
          {/* Post Caption */}
          <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap mb-4">
            {post.message}
          </div>

          {/* Media Assets - Full Size */}
          {mediaUrl && (
            <div className="bg-gray-100 flex items-center justify-center max-h-[500px] rounded-lg overflow-hidden mb-4">
              {isVideo ? (
                <video
                  src={attachment.media?.source}
                  controls
                  poster={attachment.media?.image?.src}
                  className="w-full h-auto object-cover"
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Post media"
                  className="w-full h-auto object-cover"
                />
              )}
            </div>
          )}

          {/* Reactions & Stats */}
          <div className="px-3 py-3 border-t border-gray-100 border-b flex items-center justify-between text-xs text-gray-600 mb-4">
            <div className="flex items-center gap-1">
              <div className="flex items-center">
                {reactions.map((reaction, idx) => (
                  <div
                    key={idx}
                    className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center -mr-2 border-2 border-white text-sm"
                  >
                    {reaction.emoji}
                  </div>
                ))}
              </div>
              <span className="text-gray-700 font-medium ml-1">{totalReactions}</span>
            </div>
            <div className="flex gap-3 text-gray-600">
              <span>0 Comments</span>
              <span>0 Shares</span>
            </div>
          </div>

          
        </div>
      </div>
    </div>
  );
}
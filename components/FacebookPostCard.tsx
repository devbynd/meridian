"use client";

import React, { useState } from "react";

interface FacebookPostCardProps {
  post: any;
  pageData: any;
  onOpen: (post: any) => void;
}

export default function FacebookPostCard({ post, pageData, onOpen }: FacebookPostCardProps) {
  const [expandedCaption, setExpandedCaption] = useState(false);

  // Get media from attachments
  const attachment = post.attachments?.data?.[0];
  const mediaUrl = attachment?.media?.image?.src || attachment?.media?.source || post.picture;
  const isVideo = attachment?.type?.includes("video") || false;

  // Static sample reactions
  const reactions = [
    { emoji: "👍", label: "Like", count: 124 },
    { emoji: "❤️", label: "Love", count: 45 },
    { emoji: "😂", label: "Haha", count: 12 },
  ];

  const totalReactions = reactions.reduce((sum, r) => sum + r.count, 0);

  // Check if caption is longer than 3 lines (roughly 150 characters)
  const isLongCaption = post.message?.length > 150;

  return (
    <div 
      className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow mb-3 cursor-pointer hover:border-gray-300 flex flex-col"
    >
      {/* Post Header */}
      <div className="px-3 py-2 flex items-center justify-between border-b border-gray-100">
        <div className="flex items-center gap-2">
          <img
            src={pageData?.picture?.data?.url || "https://via.placeholder.com/36"}
            alt={pageData?.name}
            className="w-9 h-9 rounded-full object-cover"
          />
          <div>
            <p className="text-xs font-semibold text-gray-900">{pageData?.name}</p>
            <p className="text-xs text-gray-500">22h</p>
          </div>
        </div>
        <button className="text-gray-500 hover:text-gray-700" onClick={(e) => e.stopPropagation()}>
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
        </button>
      </div>

      {/* Post Caption */}
      <div className="px-3 py-2 text-sm text-gray-800 leading-snug">
        <div className={expandedCaption ? "" : "line-clamp-3"}>
          {post.message}
        </div>
        {isLongCaption && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpandedCaption(!expandedCaption);
            }}
            className="text-xs text-gray-500 hover:text-gray-700 font-semibold mt-1"
          >
            {expandedCaption ? "See less" : "See more"}
          </button>
        )}
      </div>

      {/* Media Assets - Compact */}
      {mediaUrl && (
        <div 
          className="bg-gray-100 flex items-center justify-center h-40 overflow-hidden"
          onClick={() => onOpen(post)}
        >
          {isVideo ? (
            <video
              src={attachment.media?.source}
              poster={attachment.media?.image?.src}
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={mediaUrl}
              alt="Post media"
              className="w-full h-full object-cover"
            />
          )}
        </div>
      )}

      {/* Reactions & Stats Row */}
      <div className="px-3 py-2 border-t border-gray-100 border-b flex items-center justify-between text-xs text-gray-600">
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
  );
}
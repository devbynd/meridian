"use client";

import { Camera, Film, Image as ImageIcon, Layers, Play } from "lucide-react";
import { studioCompact } from "@/components/studio-readouts";

type Post = {
  id: string;
  message?: string;
  picture?: string;
  media_type?: string;
  reactions?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number } };
  shares?: { count?: number };
  attachments?: { data?: { type?: string; media?: { image?: { src?: string } } }[] };
};

export function postEngagement(post: Post) {
  return (
    (post.reactions?.summary?.total_count || 0) +
    (post.comments?.summary?.total_count || 0) +
    (post.shares?.count || 0)
  );
}

export default function FacebookPostCard({
  post,
  onOpen,
  index,
  engagement = postEngagement(post),
  showPlay,
}: {
  post: Post;
  onOpen: (post: Post) => void;
  index: number;
  engagement?: number | null;
  showPlay?: boolean;
}) {
  const attachment = post.attachments?.data?.[0];
  const thumbnail = attachment?.media?.image?.src || post.picture;
  const mediaType = post.media_type?.toUpperCase() || attachment?.type?.toUpperCase() || "";
  const isVideo = mediaType.includes("VIDEO") || mediaType === "REEL";
  const isCarousel = mediaType.includes("CAROUSEL");
  const icon = isVideo ? Film : isCarousel ? Layers : Camera;
  const badge = isVideo ? "Video" : isCarousel ? "Carousel" : "Post";
  const Icon = icon;
  return (
    <button
      type="button"
      className={`studio-content-post studio-content-tone-${index % 4}`}
      onClick={() => onOpen(post)}
      aria-label={`View ${post.message || badge}`}
    >
      {thumbnail ? (
        <img src={thumbnail} loading="lazy" alt="" className="studio-content-image" />
      ) : (
        <ImageIcon size={22} className="studio-content-placeholder" />
      )}
      <span className="studio-content-format">
        <Icon size={12} />
        {badge}
      </span>
      {(showPlay ?? isVideo) && <Play size={23} className="studio-content-play" aria-hidden="true" />}
      <span className="studio-content-caption">
        <strong>{engagement === null ? "\u2014" : studioCompact.format(engagement)}</strong>
        <span className="sr-only"> interactions. </span>
        <span className="truncate">{post.message || "Open post"}</span>
      </span>
    </button>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Play, RefreshCw } from "lucide-react";
import PostModal from "@/components/PostModal";
import FacebookPostCard, { postEngagement } from "@/components/FacebookPostCard";

type Feed = {
  page?: Record<string, unknown>;
  posts?: Array<Parameters<typeof postEngagement>[0] & {
    created_time?: string;
    timestamp?: string;
    created_at?: string;
  }>;
  nextCursor?: string | null;
  periodPostCount?: number | null;
  periodPostCountComplete?: boolean;
};

export function PostStrip<Post extends { id: string }>({ posts, hasMore, loading, loadMore, renderPost }: {
  posts: Post[];
  hasMore: boolean;
  loading: boolean;
  loadMore: () => Promise<boolean>;
  renderPost: (post: Post, index: number) => ReactNode;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const pageSize = useRef(4);
  const [size, setSize] = useState(4);
  const [pageIndex, setPageIndex] = useState(0);
  // Remember exactly which posts were shown. New high-ranking posts can
  // enter anywhere in the sorted list when Meta returns another batch.
  const [history, setHistory] = useState<string[][]>([]);
  useEffect(() => {
    const row = strip.current;
    if (!row) return;
    const observer = new ResizeObserver(() => {
      const nextSize = Number(getComputedStyle(row).getPropertyValue("--posts-per-page")) || 4;
      if (nextSize === pageSize.current) return;
      pageSize.current = nextSize;
      setSize(nextSize);
      setHistory([]);
      setPageIndex(0);
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const seen = new Set(history.flat());
  const remaining = posts.filter(post => !seen.has(post.id));
  const savedPage = history[pageIndex];
  const postsById = new Map(posts.map(post => [post.id, post]));
  const page = savedPage
    ? savedPage.flatMap(id => {
        const post = postsById.get(id);
        return post ? [post] : [];
      })
    : remaining.slice(0, size);
  const canAdvance = Boolean(savedPage) || remaining.length > size || hasMore;
  const shownBeforePage = history.slice(0, pageIndex).reduce((total, ids) => total + ids.length, 0);

  async function next() {
    if (loading || !canAdvance) return;
    if (savedPage) {
      setPageIndex(pageIndex + 1);
      return;
    }
    if (remaining.length <= size && !(await loadMore())) return;
    if (size !== pageSize.current) return;
    if (page.length) {
      setHistory(previous => [...previous, page.map(post => post.id)]);
      setPageIndex(pageIndex + 1);
    }
  }

  function back() {
    if (!loading && pageIndex > 0) setPageIndex(pageIndex - 1);
  }

  return (
    <div className="studio-post-carousel">
      <div ref={strip} className="studio-content-strip" tabIndex={0} role="group"
        aria-label="Top posts" aria-busy={loading}
        onKeyDown={event => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            if (event.key === "ArrowRight") void next();
            else back();
          }
        }}
        onTouchStart={event => { touch.current = event.touches[0].clientX; }}
        onTouchEnd={event => {
          if (touch.current === null) return;
          const distance = event.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (distance < -50) void next();
          if (distance > 50) back();
        }}>
        {page.map(renderPost)}
      </div>
      <span className="sr-only" role="status">
        {loading ? "Loading posts" : page.length
          ? `Showing posts ${shownBeforePage + 1} to ${shownBeforePage + page.length} of ${posts.length} loaded`
          : "No posts loaded"}
      </span>
      {!page.length && <p className="studio-overview-empty">Check older posts for this period.</p>}
      {pageIndex > 0 && (
        <button type="button" className="studio-post-arrow no-export" aria-label="Previous posts"
          disabled={loading} onClick={back}>
          <ChevronLeft size={18} />
        </button>
      )}
      {(canAdvance || loading) && (
        <button type="button" className="studio-post-arrow studio-post-next no-export"
          aria-label={loading ? "Loading posts" : "See more posts"} disabled={loading}
          onClick={() => void next()}>
          {loading ? <RefreshCw size={16} className="animate-spin" /> : <ChevronRight size={18} />}
        </button>
      )}
    </div>
  );
}

export function useTopContent(
  clientId: string | null,
  platform: "facebook" | "instagram",
  appliedStartDate: string,
  appliedEndDate: string,
) {
  const isInstagram = platform === "instagram";
  const platformLabel = isInstagram ? "Instagram" : "Facebook";
  const [pageData, setPageData] = useState<Feed['page'] | null>(null);
  const [posts, setPosts] = useState<NonNullable<Feed['posts']>>([]);
  const [postSort, setPostSort] = useState<"engagement" | "recent">("engagement");
  const [postsNextCursor, setPostsNextCursor] = useState<string | null>(null);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const [morePostsError, setMorePostsError] = useState("");
  const [periodPostCount, setPeriodPostCount] = useState<number | null>(null);
  const [periodPostCountComplete, setPeriodPostCountComplete] = useState(false);
  const [selectedPost, setSelectedPost] = useState<(typeof posts)[number] | null>(null);
  const postsContext = `${clientId}:${platform}:${appliedStartDate}:${appliedEndDate}`;
  const postsContextRef = useRef(postsContext);
  postsContextRef.current = postsContext;

  const setFeed = useCallback((pageRes: Feed | null) => {
    setSelectedPost(null);
    setLoadingMorePosts(false);
    setMorePostsError("");
    setPageData(pageRes?.page || null);
    setPosts(Array.isArray(pageRes?.posts) ? pageRes.posts : []);
    setPostsNextCursor(typeof pageRes?.nextCursor === "string" ? pageRes.nextCursor : null);
    setPeriodPostCount(
      typeof pageRes?.periodPostCount === "number"
        ? pageRes.periodPostCount
        : null,
    );
    setPeriodPostCountComplete(pageRes?.periodPostCountComplete === true);
  }, []);

  const selectedStart = appliedStartDate
    ? new Date(appliedStartDate + "T00:00:00")
    : null;
  const selectedEnd = appliedEndDate ? new Date(appliedEndDate + "T00:00:00") : null;
  if (selectedEnd) selectedEnd.setHours(23, 59, 59, 999);

  const postTime = (post: (typeof posts)[number]) =>
    Date.parse(post.created_time || post.timestamp || post.created_at || "");
  const inPeriod = (post: (typeof posts)[number]) =>
    !selectedStart || !selectedEnd ||
    (postTime(post) >= selectedStart.getTime() && postTime(post) <= selectedEnd.getTime());
  const pastPeriod = (batch: typeof posts) =>
    selectedStart && batch.length > 0 && postTime(batch[batch.length - 1]) < selectedStart.getTime();
  const periodPosts = posts.filter(inPeriod);
  const periodComplete = !isInstagram && periodPostCountComplete &&
    periodPostCount !== null && periodPosts.length >= periodPostCount;
  const canFetchPosts = Boolean(postsNextCursor) && !periodComplete && !pastPeriod(posts);

  const sortedPosts = postSort === "engagement" ? [...periodPosts].sort((first, second) => postEngagement(second) - postEngagement(first)) : periodPosts;

  const loadMorePosts = async () => {
    if (!clientId || loadingMorePosts || !postsNextCursor) return false;
    const requestContext = postsContext;
    setLoadingMorePosts(true);
    setMorePostsError("");
    try {
      const ids = new Set(posts.map(post => post.id));
      const visited = new Set<string>();
      let cursor: string | null = postsNextCursor;
      // Meta paginates the entire feed, including posts outside the date filter.
      while (cursor && visited.size < 5) {
        visited.add(cursor);
        const params: URLSearchParams = new URLSearchParams({ clientId, platform, postsOnly: "1", after: cursor });
        const response = await fetch(`/api/meta/page?${params}`, { cache: "no-store" });
        const result = await response.json();
        if (!response.ok || result.error) throw new Error(result.error || "Unable to load more posts.");
        if (postsContextRef.current !== requestContext) return false;
        const batch: typeof posts = Array.isArray(result.posts) ? result.posts : [];
        const fresh = batch.filter(post => {
          if (ids.has(post.id)) return false;
          ids.add(post.id);
          return true;
        });
        cursor = typeof result.nextCursor === "string" && !visited.has(result.nextCursor)
          && !pastPeriod(batch) ? result.nextCursor : null;
        setPostsNextCursor(cursor);
        if (fresh.length) setPosts(current => [...current, ...fresh]);
        if (fresh.some(inPeriod)) return true;
      }
      setMorePostsError(cursor ? "No matches yet. Try again to check older posts." : "All posts for this period are shown.");
    } catch (error) {
      if (postsContextRef.current === requestContext) setMorePostsError(error instanceof Error ? error.message : "Unable to load more posts.");
    } finally {
      if (postsContextRef.current === requestContext) setLoadingMorePosts(false);
    }
    return false;
  };

  const content = (
    <section
      className="studio-tile studio-overview-content"
      aria-labelledby="recent-content"
    >
      <header className="studio-overview-card-header">
        <h2 id="recent-content">
          <Play size={16} />
          {platformLabel} {"\u00b7"} Top content
        </h2>
        <div className="studio-segments" aria-label="Sort posts">
          <button
            type="button"
            aria-pressed={postSort === "engagement"}
            onClick={() => setPostSort("engagement")}
          >
            Engagement
          </button>
          <button
            type="button"
            aria-pressed={postSort === "recent"}
            onClick={() => setPostSort("recent")}
          >
            Recent
          </button>
        </div>
      </header>
      {sortedPosts.length > 0 || canFetchPosts ? (
        <PostStrip
          key={postsContext + postSort}
          posts={sortedPosts}
          hasMore={canFetchPosts}
          loading={loadingMorePosts}
          loadMore={loadMorePosts}
          renderPost={(post, index) => (
            <FacebookPostCard key={post.id} post={post} index={index} onOpen={setSelectedPost} />
          )}
        />
      ) : (
        <p className="studio-overview-empty">No posts loaded for this period.</p>
      )}
      {morePostsError && (
        <p role="alert" className="mt-3 text-sm text-accent-ink">
          {morePostsError}
        </p>
      )}
    </section>
  );

  const postModal = selectedPost && (
    <PostModal
      videoContext={clientId ? { clientId, platform } : undefined}
      post={selectedPost}
      pageData={pageData}
      isOpen={!!selectedPost}
      onClose={() => setSelectedPost(null)}
    />
  );

  return { pageData, periodPostCount, periodPosts, loadedCount: periodPosts.length, setFeed, content, postModal };
}

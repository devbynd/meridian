"use client";

import Skeleton from "react-loading-skeleton";

type KeywordTableSkeletonProps = {
  columnCount: number;
};

export default function KeywordTableSkeleton({
  columnCount,
}: KeywordTableSkeletonProps) {
  return (
    <>
      {[...Array(7)].map((_, rowIndex) => (
        <tr key={rowIndex} className="border-b border-[var(--border-soft)]">
          {[...Array(columnCount)].map((__, columnIndex) => (
            <td key={columnIndex} className="px-3 py-3">
              <Skeleton
                height={columnIndex === 1 ? 16 : 13}
                width={columnIndex === 1 ? 170 : 82}
                borderRadius={5}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

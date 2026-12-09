import type { CSSProperties } from "react";

const avatarTones = [
  ["#fb6d10", "#b92613"],
  ["#e960a7", "#952253"],
  ["#24c8b6", "#10716f"],
  ["#a381f3", "#5f2caf"],
  ["#77706a", "#4a433e"],
  ["#2dc998", "#087b5e"],
  ["#f9b51e", "#a85c09"],
  ["#559af3", "#254fc0"],
] as const;

export function StudioAvatar({
  name,
  single = false,
  className = "",
}: {
  name: string;
  single?: boolean;
  className?: string;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, single ? 1 : 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
  const hash = Array.from(name).reduce(
    (total, letter) => (total * 31 + letter.charCodeAt(0)) >>> 0,
    0,
  );
  const [from, to] = avatarTones[hash % avatarTones.length];
  return (
    <span
      aria-hidden="true"
      className={`studio-avatar ${className}`}
      style={{ "--avatar-from": from, "--avatar-to": to } as CSSProperties}
    >
      {initials}
    </span>
  );
}

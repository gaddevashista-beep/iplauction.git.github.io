import { getTeam } from "@/lib/constants";

export function TeamBadge({
  code,
  size = "md",
  showName = false,
}: {
  code: string | null | undefined;
  size?: "sm" | "md" | "lg";
  showName?: boolean;
}) {
  const team = getTeam(code);
  if (!team) return null;
  const dims = size === "sm" ? "h-6 min-w-6 px-1.5 text-[10px]" : size === "lg" ? "h-12 min-w-12 px-3 text-base" : "h-8 min-w-8 px-2 text-xs";
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`inline-flex items-center justify-center rounded-md font-black tracking-wide shadow-sm ${dims}`}
        style={{ background: team.primary, color: team.text, boxShadow: `inset 0 -2px 0 ${team.secondary}` }}
      >
        {team.code}
      </span>
      {showName && <span className="font-semibold">{team.name}</span>}
    </span>
  );
}

export function StatusNotice({
  title,
  detail,
  tone = "warn",
}: {
  title: string;
  detail?: string | null;
  tone?: "warn" | "error" | "info";
}) {
  const styles =
    tone === "error"
      ? "border-[#EF4444]/30 bg-[#EF4444]/10 text-red-100"
      : tone === "info"
        ? "border-sky-400/30 bg-sky-500/10 text-sky-100"
        : "border-[#F59E0B]/30 bg-[#F59E0B]/10 text-amber-100";
  return (
    <div className={`rounded-md border px-3 py-2.5 text-sm ${styles}`}>
      <div className="font-medium">{title}</div>
      {detail ? <div className="mt-1 text-xs opacity-90">{detail}</div> : null}
    </div>
  );
}

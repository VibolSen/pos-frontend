export default function GlobalLoading() {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-3 p-8 text-zinc-500 dark:text-zinc-400">
      <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-zinc-200 border-t-emerald-600 dark:border-zinc-800 dark:border-t-emerald-500" />
      <p className="text-xs font-medium tracking-wide">Loading...</p>
    </div>
  );
}

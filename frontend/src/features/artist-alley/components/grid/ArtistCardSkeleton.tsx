export function ArtistCardSkeleton() {
  return (
    <div className="border-ink flex animate-pulse flex-col border-2 bg-white shadow-[4px_4px_0_var(--ink)] dark:bg-zinc-900">
      <div className="border-ink aspect-[16/10] w-full border-b-2 bg-zinc-200 dark:bg-zinc-800" />
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <div className="h-5 w-2/3 bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-2 h-3.5 w-1/3 bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-3 flex gap-1.5">
          <div className="h-5 w-14 bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-5 w-14 bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <div className="flex gap-1.5">
            <div className="h-7 w-7 bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-7 w-7 bg-zinc-200 dark:bg-zinc-800" />
          </div>
          <div className="h-7 w-7 bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

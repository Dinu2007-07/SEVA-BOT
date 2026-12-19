export function DashboardLoadingSkeleton() {
  return (
    <div
      className="min-h-screen flex flex-col bg-[#F4EFE4]"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {/* Header skeleton */}
      <div className="sticky top-0 z-30 border-b border-[#DFD7C4] bg-[#FAF7F0]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-24 animate-pulse rounded-xl bg-[#E8E1D1]" />
            <div className="h-11 w-11 animate-pulse rounded-2xl bg-[#1B4332]/20" />
            <div className="space-y-1.5">
              <div className="h-4 w-28 animate-pulse rounded-md bg-[#E8E1D1]" />
              <div className="h-3 w-20 animate-pulse rounded-md bg-[#EFE9DC]" />
            </div>
          </div>
          <div className="h-9 w-28 animate-pulse rounded-xl bg-[#E8E1D1]" />
        </div>
      </div>

      {/* Content skeleton */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        <div className="h-28 w-full animate-pulse rounded-3xl bg-[#1B4332]/15" />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-32 animate-pulse rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0]" />
          <div className="h-32 animate-pulse rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0]" />
          <div className="h-32 animate-pulse rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0]" />
        </div>

        <div className="space-y-3 rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-6">
          <div className="h-5 w-48 animate-pulse rounded-lg bg-[#E8E1D1]" />
          <div className="h-4 w-full animate-pulse rounded-md bg-[#EFE9DC]" />
          <div className="h-4 w-4/5 animate-pulse rounded-md bg-[#EFE9DC]" />
          <div className="mt-4 h-12 w-full animate-pulse rounded-2xl bg-[#1B4332]/15" />
        </div>
      </main>
    </div>
  );
}

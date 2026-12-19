export function DashboardLoadingSkeleton() {
  return (
    <div
      className="min-h-screen flex flex-col bg-[#F4F8F5]"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {/* Header skeleton — Obsidian Forest */}
      <div className="sticky top-0 z-30 border-b border-[#10B981]/25 bg-[#06140F]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="h-11 w-24 animate-pulse rounded-xl bg-[#0B261C]" />
            <div className="h-11 w-11 animate-pulse rounded-2xl border border-[#10B981]/30 bg-[#0B261C]" />
            <div className="space-y-1.5">
              <div className="h-4 w-28 animate-pulse rounded-md bg-[#12382A]" />
              <div className="h-3 w-20 animate-pulse rounded-md bg-[#D4AF37]/25" />
            </div>
          </div>
          <div className="h-10 w-32 animate-pulse rounded-2xl border border-[#10B981]/25 bg-[#0B261C]" />
        </div>
      </div>

      {/* Content skeleton — Crisp High-Contrast Light Surface */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        <div className="h-28 w-full animate-pulse rounded-3xl border border-[#10B981]/20 bg-[#0B261C]" />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-32 animate-pulse rounded-3xl border border-[#D8E4DD] bg-white" />
          <div className="h-32 animate-pulse rounded-3xl border border-[#D8E4DD] bg-white" />
          <div className="h-32 animate-pulse rounded-3xl border border-[#D4AF37]/40 bg-white" />
        </div>

        <div className="space-y-3 rounded-3xl border border-[#D8E4DD] bg-white p-6">
          <div className="h-5 w-48 animate-pulse rounded-lg bg-[#E7F0EA]" />
          <div className="h-4 w-full animate-pulse rounded-md bg-[#F4F8F5]" />
          <div className="h-4 w-4/5 animate-pulse rounded-md bg-[#F4F8F5]" />
          <div className="mt-4 h-12 w-full animate-pulse rounded-2xl bg-[#10B981]/20" />
        </div>
      </main>
    </div>
  );
}

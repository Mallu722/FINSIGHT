export function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading workspace content">
      <div className="h-8 w-64 bg-slate-200/80 rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-28 bg-white rounded-xl border border-[#E5EAF0] p-5" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-72 bg-white rounded-xl border border-[#E5EAF0]" />
        <div className="h-72 bg-white rounded-xl border border-[#E5EAF0]" />
      </div>
    </div>
  );
}

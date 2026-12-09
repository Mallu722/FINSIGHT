import { AlertCircle } from "lucide-react";

export function ErrorState({ title = "Unable to load data", message, onRetry }: { title?: string; message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="bg-red-50/80 rounded-xl border border-red-200 p-5 text-[#172538]">
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-[#D64D4D] shrink-0 mt-0.5" />
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-[#D64D4D]">{title}</h3>
          <p className="text-xs text-[#68778A] mt-1">{message}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-3 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-[#D64D4D] hover:bg-red-50"
            >
              Retry Request
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

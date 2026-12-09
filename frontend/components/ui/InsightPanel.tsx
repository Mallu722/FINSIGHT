import { Lightbulb } from "lucide-react";

export function InsightPanel({ insights }: { insights: string[] }) {
  return (
    <section className="bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-7 w-7 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#168C83]">
          <Lightbulb className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-[15px] font-semibold text-[#172538]">Calculated Analytical Insights</h3>
          <p className="text-xs text-[#68778A]">Generated strictly from observed statistical patterns in your uploaded dataset.</p>
        </div>
      </div>

      {insights.length === 0 ? (
        <p className="text-xs text-[#68778A] italic">
          Upload a labelled dataset to compute observed delinquency behavior comparisons.
        </p>
      ) : (
        <ul className="space-y-2">
          {insights.map((text, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm text-[#172538] bg-[#F5F7FA] rounded-lg px-3.5 py-2.5 border border-[#E5EAF0]">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#168C83] shrink-0" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

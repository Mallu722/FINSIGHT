"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const BUCKET_COLORS = ["#3567D4", "#5B86E5", "#168C83", "#D99A28", "#D64D4D"];
const LINE_COLORS = ["#3567D4", "#168C83", "#14243A", "#D99A28", "#68778A"];
const SEGMENT_COLORS = ["#3567D4", "#168C83", "#D99A28", "#D64D4D", "#68778A"];

export function RiskBucketBarChart({
  buckets,
}: {
  buckets: Array<{ bucket: string; count: number; pct: number }>;
}) {
  if (buckets.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-[#68778A]">
        Train a model on your dataset to inspect predicted risk probability buckets.
      </div>
    );
  }
  return (
    <div className="h-56" aria-label="Customer Risk Probability Buckets">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={buckets} margin={{ top: 20, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
          <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: "#68778A" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#68778A" }} axisLine={false} tickLine={false} unit="%" />
          <Tooltip
            formatter={(_val: number, _name: string, props: any) => [
              `${props.payload.pct}% (${props.payload.count} borrowers)`,
              "Share",
            ]}
          />
          <Bar dataKey="pct" radius={[6, 6, 0, 0]} maxBarSize={56}>
            <LabelList dataKey="pct" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 11, fill: "#172538", fontWeight: 600 }} />
            {buckets.map((entry, idx) => (
              <Cell key={entry.bucket} fill={BUCKET_COLORS[idx] || "#3567D4"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DefaultClassProportionPanel({
  data,
}: {
  data: Array<{ label: string; class_value: number; count: number }>;
}) {
  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-[#68778A]">
        Upload a labelled dataset (SeriousDlqin2yrs) to inspect historical class distribution.
      </div>
    );
  }

  const total = Math.max(1, data.reduce((sum, d) => sum + d.count, 0));
  const c0 = data.find((d) => d.class_value === 0)?.count ?? 0;
  const c1 = data.find((d) => d.class_value === 1)?.count ?? 0;
  const pct0 = ((c0 / total) * 100).toFixed(1);
  const pct1 = ((c1 / total) * 100).toFixed(1);

  return (
    <div className="h-56 flex flex-col justify-center space-y-6">
      <div>
        <div className="flex justify-between text-xs text-[#68778A] mb-2">
          <span>Observed Class Proportion ({total.toLocaleString()} records)</span>
          <span>Target: SeriousDlqin2yrs</span>
        </div>
        <div className="w-full h-5 rounded-md overflow-hidden flex bg-[#F5F7FA] border border-[#E5EAF0]">
          <div style={{ width: `${pct0}%` }} className="bg-[#3567D4] h-full transition-all" />
          <div style={{ width: `${pct1}%` }} className="bg-[#D64D4D] h-full transition-all" />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm py-2 px-3 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#3567D4]" />
            <span className="font-medium text-[#172538]">Non-Default (Class 0)</span>
          </div>
          <div className="tabular-nums text-xs">
            <span className="text-[#68778A] mr-3">{c0.toLocaleString()}</span>
            <strong className="text-[#172538]">{pct0}%</strong>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm py-2 px-3 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#D64D4D]" />
            <span className="font-medium text-[#172538]">Serious Delinquency (Class 1)</span>
          </div>
          <div className="tabular-nums text-xs">
            <span className="text-[#68778A] mr-3">{c1.toLocaleString()}</span>
            <strong className="text-[#D64D4D]">{pct1}%</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ModelRocComparisonPanel({
  models,
}: {
  models: Array<{
    model_name: string;
    roc_auc: number | null;
    roc_curve: Array<{ fpr: number; tpr: number }>;
  }>;
}) {
  if (models.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-[#68778A]">
        Train models to compare ROC curves across algorithms.
      </div>
    );
  }

  const topModels = [...models]
    .sort((a, b) => (b.roc_auc ?? 0) - (a.roc_auc ?? 0))
    .slice(0, 4);

  // Merge curve points by index for clean multi-series chart
  const firstCurve = topModels[0]?.roc_curve || [];
  const chartData = firstCurve.map((pt, idx) => {
    const row: Record<string, number> = { fpr: pt.fpr };
    topModels.forEach((m) => {
      row[m.model_name] = m.roc_curve[idx]?.tpr ?? pt.fpr;
    });
    return row;
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center min-h-[224px]">
      <div className="sm:col-span-7 h-52">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
              <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 10, fill: "#68778A" }} />
              <YAxis domain={[0, 1]} tick={{ fontSize: 10, fill: "#68778A" }} />
              <Tooltip />
              {topModels.map((m, idx) => (
                <Line
                  key={m.model_name}
                  type="monotone"
                  dataKey={m.model_name}
                  stroke={LINE_COLORS[idx] || "#3567D4"}
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-[#68778A]">
            Re-train model to populate ROC coordinates.
          </div>
        )}
      </div>

      <div className="sm:col-span-5 space-y-2.5">
        {topModels.map((m, idx) => (
          <div key={m.model_name} className="flex items-center justify-between text-xs py-1.5 border-b border-[#E5EAF0] last:border-b-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: LINE_COLORS[idx] || "#3567D4" }}
              />
              <span className="font-medium text-[#172538] truncate">{m.model_name}</span>
            </div>
            <span className="font-semibold tabular-nums text-[#172538]">
              {m.roc_auc !== null ? m.roc_auc.toFixed(4) : "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SegmentProgressBarsPanel({
  segments,
}: {
  segments: Array<{ segment_id: number; label: string; customer_count: number; share_pct: number }>;
}) {
  if (segments.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-[#68778A]">
        Train a model to generate K-Means behavioral segments.
      </div>
    );
  }

  return (
    <div className="space-y-4 py-1">
      {segments.map((seg, idx) => (
        <div key={seg.segment_id} className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#172538]">{seg.label}</span>
            <span className="tabular-nums text-[#68778A]">
              <strong className="text-[#172538]">{seg.customer_count.toLocaleString()}</strong> ({seg.share_pct}%)
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#F5F7FA] border border-[#E5EAF0] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min(100, seg.share_pct)}%`,
                backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

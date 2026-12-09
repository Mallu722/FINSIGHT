import React from "react";

export interface ColumnDef<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  emptyMessage = "No records found.",
}: {
  columns: ColumnDef<T>[];
  rows: T[];
  emptyMessage?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-[#68778A]">{emptyMessage}</div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left border-collapse">
        <thead>
          <tr className="border-b border-[#E5EAF0] bg-[#F5F7FA]/80 text-[11px] font-semibold uppercase tracking-wider text-[#68778A]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-3 ${col.align === "right" ? "text-right" : "text-left"}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5EAF0]">
          {rows.map((row, idx) => (
            <tr key={idx} className="hover:bg-[#F5F7FA]/60 transition-colors">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3 text-[#172538] ${col.align === "right" ? "text-right tabular-nums" : "text-left"}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

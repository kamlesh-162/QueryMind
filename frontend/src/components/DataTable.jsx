import React, { useMemo, useState } from "react";

// Displays SQL query results inside a clean, sortable table.
export default function DataTable({ result, compact }) {
  const [sortCol, setSortCol] = useState(null);
  const [sortAsc, setSortAsc] = useState(true);

  const visibleRows = useMemo(() => {
    const rows = result.rows.slice();

    if (sortCol !== null) {
      const dir = sortAsc ? 1 : -1;
      rows.sort((a, b) => {
        const va = a[sortCol];
        const vb = b[sortCol];
        if (va == null && vb == null) return 0;
        if (va == null) return 1;
        if (vb == null) return -1;
        if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
        return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir;
      });
    }

    return rows;
  }, [result.rows, sortCol, sortAsc]);

  function handleSort(colIndex) {
    if (sortCol === colIndex) {
      setSortAsc(!sortAsc);
    } else {
      setSortCol(colIndex);
      setSortAsc(true);
    }
  }

  if (!result.columns.length || !result.rows.length) {
    return (
      <div className="rounded-xl border border-dashed border-line dark:border-dark-line bg-canvas/60 dark:bg-dark-canvas/60 px-4 py-8 text-center text-sm text-ink-muted dark:text-dark-muted">
        Query ran successfully, but returned 0 rows.
      </div>
    );
  }

  const cellPad = compact
    ? "px-2.5 py-1.5 text-xs"
    : "px-2.5 py-2 text-xs sm:px-3.5 sm:py-2.5 sm:text-sm";

  return (
    <div className="max-h-80 w-full overflow-auto overscroll-x-contain rounded-xl border border-line dark:border-transparent dark:bg-dark-canvas/40">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              {result.columns.map((col, idx) => {
                const arrow = sortCol === idx ? (sortAsc ? " ▲" : " ▼") : "";
                return (
                  <th
                    key={`${col}-${idx}`}
                    onClick={() => handleSort(idx)}
                    className={`sticky top-0 z-10 cursor-pointer select-none whitespace-nowrap border-b border-line-strong dark:border-dark-line-strong bg-muted-bg dark:bg-dark-elevated font-semibold text-ink dark:text-dark-ink hover:opacity-80 ${cellPad}`}
                  >
                    {col}
                    {arrow}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="transition hover:bg-canvas/70 dark:hover:bg-dark-elevated/60"
              >
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className={`whitespace-nowrap border-b border-line/70 dark:border-dark-line/70 text-ink dark:text-dark-ink ${cellPad}`}
                  >
                    {cell === null ? (
                      <span className="text-xs text-ink-dim dark:text-dark-dim">NULL</span>
                    ) : (
                      String(cell)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
  );
}

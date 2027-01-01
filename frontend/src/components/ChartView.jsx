import React, { useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";

// Original Altair/Vega-Lite minimal palette (same look as app.py)
const ALTAIR_BLUE = "#4c78a8";
const ALTAIR_AREA_FILL = "rgba(76, 120, 168, 0.55)";
const ALTAIR_PALETTE = [
  "#4c78a8", "#f58518", "#e45756", "#72b7b2", "#54a24b",
  "#eeca3b", "#b279a2", "#ff9da6", "#9d755d", "#bab0ac",
];

// Renders a minimal Altair-style Chart.js visualization for a chat answer.
export default function ChartView({ result, theme, defaultChartPref, compact }) {
  const numCols = result.column_types.numeric || [];
  const dateCols = result.column_types.date || [];
  const catCols = result.column_types.categorical || [];
  const xCandidates = [...dateCols, ...catCols, ...numCols];

  const initialType =
    defaultChartPref && defaultChartPref !== "auto"
      ? defaultChartPref
      : result.suggested_chart || "bar";

  const [chartType, setChartType] = useState(initialType);
  const [xCol, setXCol] = useState(result.default_x || xCandidates[0] || "");
  const [yCol, setYCol] = useState(result.default_y || numCols[0] || "");
  const [errorMsg, setErrorMsg] = useState("");
  const [isNarrow, setIsNarrow] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  const canvasRef = useRef(null);
  const chartInstanceRef = useRef(null);

  const canPlot = numCols.length > 0 && result.rows.length >= 2;

  useEffect(() => {
    function handleResize() {
      setIsNarrow(window.innerWidth < 640);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!canPlot || !canvasRef.current) return;

    const xIdx = result.columns.indexOf(xCol);
    const yIdx = result.columns.indexOf(yCol);
    if (xIdx < 0 || yIdx < 0) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
      chartInstanceRef.current = null;
    }

    setErrorMsg("");

    let labels = [];
    let values = [];
    let scatterPoints = [];

    if (chartType === "scatter") {
      result.rows.forEach((row) => {
        const xv = Number(row[xIdx]);
        const yv = Number(row[yIdx]);
        if (!Number.isNaN(xv) && !Number.isNaN(yv)) {
          scatterPoints.push({ x: xv, y: yv });
        }
      });
      if (!scatterPoints.length) {
        setErrorMsg("Scatter plot needs numeric values on both axes.");
        return;
      }
    } else {
      const grouped = new Map();
      result.rows.forEach((row) => {
        const key = String(row[xIdx] ?? "NULL");
        const val = Number(row[yIdx]);
        if (Number.isNaN(val)) return;
        if (grouped.has(key)) {
          grouped.set(key, grouped.get(key) + val);
        } else {
          grouped.set(key, val);
        }
      });
      labels = Array.from(grouped.keys());
      values = Array.from(grouped.values());

      if (!labels.length) {
        setErrorMsg("No valid numeric values to plot.");
        return;
      }
      if (chartType === "pie" && values.some((v) => v < 0)) {
        setErrorMsg("Pie charts cannot show negative values. Pick Bar or Line.");
        return;
      }
    }

    const ctx = canvasRef.current.getContext("2d");
    const light = theme === "light";
    const isPie = chartType === "pie";
    const isLineLike = chartType === "line" || chartType === "area";
    const chartJsType = isPie ? "doughnut" : chartType === "area" ? "line" : chartType;

    const dataset =
      chartType === "scatter"
        ? {
            label: `${yCol} vs ${xCol}`,
            data: scatterPoints,
            backgroundColor: ALTAIR_BLUE,
            borderColor: ALTAIR_BLUE,
            pointRadius: 5,
            pointHoverRadius: 7,
          }
        : {
            label: yCol,
            data: values,
            backgroundColor: isPie || chartType === "bar"
              ? labels.map((_, i) => ALTAIR_PALETTE[i % ALTAIR_PALETTE.length])
              : chartType === "area"
              ? ALTAIR_AREA_FILL
              : ALTAIR_BLUE,
            borderColor: isPie
              ? light ? "#fbfbfd" : "#18181b"
              : chartType === "bar"
              ? labels.map((_, i) => ALTAIR_PALETTE[i % ALTAIR_PALETTE.length])
              : ALTAIR_BLUE,
            borderWidth: isLineLike ? 2 : isPie ? 1.5 : 0,
            borderRadius: chartType === "bar" ? 2 : 0,
            fill: chartType === "area",
            tension: 0,
            pointRadius: isLineLike ? 3.5 : 0,
            pointHoverRadius: isLineLike ? 6 : 0,
            pointBackgroundColor: ALTAIR_BLUE,
          };

    chartInstanceRef.current = new Chart(ctx, {
      type: chartJsType,
      data: {
        labels: chartType === "scatter" ? undefined : labels,
        datasets: [dataset],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: isPie ? "45%" : undefined,
        animation: { duration: 400, easing: "easeOutQuart" },
        plugins: {
          legend: {
            display: isPie,
            position: isNarrow ? "bottom" : "right",
            labels: {
              color: light ? "#3a3d45" : "#c9cbd2",
              padding: isNarrow ? 8 : 12,
              font: { family: "Inter", size: isNarrow ? 11 : 12 },
            },
          },
          tooltip: {
            backgroundColor: light ? "rgba(27, 28, 32, 0.94)" : "rgba(20, 21, 24, 0.96)",
            borderColor: light ? "rgba(27, 28, 32, 0.16)" : "rgba(232, 232, 236, 0.22)",
            borderWidth: 1,
            titleColor: "#ececef",
            bodyColor: "#c5c7ce",
            padding: 10,
            cornerRadius: 8,
          },
        },
        scales: isPie
          ? {}
          : {
              x: {
                title: { display: true, text: xCol, color: light ? "#52555d" : "#9a9ea8" },
                ticks: { color: light ? "#52555d" : "#9a9ea8" },
                grid: { color: light ? "rgba(24, 25, 29, 0.08)" : "rgba(232, 232, 236, 0.08)" },
              },
              y: {
                title: { display: true, text: yCol, color: light ? "#52555d" : "#9a9ea8" },
                ticks: { color: light ? "#52555d" : "#9a9ea8" },
                grid: { color: light ? "rgba(24, 25, 29, 0.08)" : "rgba(232, 232, 236, 0.08)" },
              },
            },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [canPlot, result, chartType, xCol, yCol, theme, isNarrow]);

  if (!canPlot) {
    return (
      <div className="rounded-xl border border-dashed border-line dark:border-transparent bg-canvas/60 dark:bg-dark-elevated/60 px-4 py-8 text-center text-sm text-ink-muted dark:text-dark-muted">
        {result.rows.length < 2
          ? "Need at least 2 rows to display a chart."
          : "No numeric columns found in this result to plot."}
      </div>
    );
  }

  const selectClass =
    "h-8 w-full rounded-lg border border-line dark:border-transparent bg-canvas dark:bg-dark-elevated px-2.5 text-xs text-ink dark:text-dark-ink outline-none focus:border-ink dark:focus:border-dark-line-strong";

  return (
    <div>
      <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-2.5">
        <select aria-label="Chart type" className={selectClass} value={chartType} onChange={(e) => setChartType(e.target.value)}>
          <option value="bar">Bar</option>
          <option value="line">Line</option>
          <option value="area">Area</option>
          <option value="scatter">Scatter</option>
          <option value="pie">Donut / Pie</option>
        </select>

        <select aria-label="X-axis" className={selectClass} value={xCol} onChange={(e) => setXCol(e.target.value)}>
          {xCandidates.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>

        <select aria-label="Y-axis" className={selectClass} value={yCol} onChange={(e) => setYCol(e.target.value)}>
          {numCols.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>
      </div>

      {errorMsg ? (
        <div className="rounded-xl border border-dashed border-line dark:border-transparent bg-canvas/60 dark:bg-dark-elevated/60 px-4 py-8 text-center text-sm text-ink-muted dark:text-dark-muted">
          {errorMsg}
        </div>
      ) : (
        <div
          className={`relative w-full min-w-0 rounded-xl border border-line dark:border-transparent bg-canvas/40 dark:bg-dark-elevated/50 p-2.5 sm:p-3 ${
            compact ? "h-56 sm:h-64" : "h-64 sm:h-80"
          }`}
        >
          <canvas ref={canvasRef} />
        </div>
      )}
    </div>
  );
}

import type { ReactNode } from "react";
import Chart from "react-apexcharts";
import type { ApexOptions } from "apexcharts";
import {
  formatChangePercent,
  type MetricComparison,
  type ModuleTrendPoint,
} from "../../lib/adminDashboardStats";

export const CHART_COLORS = {
  brand: "#4C78F5",
  sky: "#38BDF8",
  teal: "#0F766E",
  emerald: "#10B981",
  violet: "#7C3AED",
  amber: "#F59E0B",
  rose: "#F43F5E",
  cyan: "#06B6D4",
  slate: "#94A3B8",
};

const AXIS_STYLE = { colors: "#64748B", fontSize: "11px" };
const TOOLTIP = { theme: "light" as const, cssClass: "!bg-white !text-slate-700" };

export function humanize(value: string) {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/* ------------------------------------------------------------------ */
/* Card shell                                                         */
/* ------------------------------------------------------------------ */

export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex h-full flex-col rounded-2xl border border-border bg-white p-5 dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[16px] font-semibold leading-tight text-text-primary dark:text-white">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-1 text-[13px] text-text-secondary">{subtitle}</p>
          ) : null}
        </div>
        {action}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

export function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="flex flex-1 items-center justify-center rounded-xl bg-surface py-14 text-sm text-text-secondary dark:bg-slate-800/50">
      {message}
    </div>
  );
}

export function ChartCardSkeleton({ height = 260 }: { height?: number }) {
  return (
    <div className="h-full rounded-2xl border border-border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="animate-pulse space-y-4">
        <div className="h-4 w-36 rounded bg-slate-200 dark:bg-slate-700" />
        <div
          className="rounded-xl bg-slate-100 dark:bg-slate-800"
          style={{ height }}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* KPI tile                                                           */
/* ------------------------------------------------------------------ */

export function KpiTile({
  label,
  value,
  hint,
  comparison,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  comparison?: MetricComparison;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}) {
  const change = comparison ? formatChangePercent(comparison.changePercent) : null;
  const delta = comparison?.changePercent ?? 0;
  const showChange =
    change !== null &&
    !(comparison && comparison.previous > 0 && comparison.previous < 3 && comparison.current === 0);

  return (
    <div className="rounded-2xl border border-border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
            {label}
          </p>
          <p className="mt-2 text-[26px] font-bold leading-none tracking-tight text-text-primary dark:text-white">
            {value}
          </p>
          <div className="mt-2 flex items-center gap-2">
            {showChange ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  delta > 0
                    ? "bg-emerald-50 text-emerald-700"
                    : delta < 0
                      ? "bg-rose-50 text-rose-700"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {change}
              </span>
            ) : null}
            {hint ? (
              <span className="truncate text-[12px] text-text-secondary">{hint}</span>
            ) : null}
          </div>
        </div>
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}
        >
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trend (area / bar)                                                 */
/* ------------------------------------------------------------------ */

export type TrendSeries = {
  key: string;
  name: string;
  color: string;
  /** Plot on the secondary (right) axis as a line. */
  line?: boolean;
  format?: (value: number) => string;
};

export function TrendChart({
  points,
  series,
  kind = "area",
  stacked = false,
  height = 280,
  valueFormatter = (value: number) => String(Math.round(value)),
  emptyMessage = "No activity in this period.",
}: {
  points: ModuleTrendPoint[];
  series: TrendSeries[];
  kind?: "area" | "bar";
  stacked?: boolean;
  height?: number;
  valueFormatter?: (value: number) => string;
  emptyMessage?: string;
}) {
  const hasData = points.some((point) =>
    series.some((item) => Number(point[item.key]) > 0),
  );
  if (!hasData) return <ChartEmpty message={emptyMessage} />;

  const hasLine = series.some((item) => item.line);
  const mixed = hasLine;

  const chartSeries = series.map((item) => ({
    name: item.name,
    type: item.line ? "line" : kind,
    data: points.map((point) => Number(point[item.key]) || 0),
  }));

  const primary = series.filter((item) => !item.line);
  const primaryMax = Math.max(
    ...points.map((point) =>
      stacked
        ? primary.reduce((sum, item) => sum + (Number(point[item.key]) || 0), 0)
        : Math.max(...primary.map((item) => Number(point[item.key]) || 0), 0),
    ),
    1,
  );

  const options: ApexOptions = {
    chart: {
      fontFamily: "inherit",
      stacked,
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: { enabled: true, speed: 350 },
    },
    colors: series.map((item) => item.color),
    stroke: {
      width: series.map((item) => (item.line || kind === "area" ? 2.5 : 0)),
      curve: "smooth",
    },
    fill: {
      type: series.map((item) =>
        item.line ? "solid" : kind === "area" ? "gradient" : "solid",
      ),
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.32,
        opacityTo: 0.04,
        stops: [0, 90, 100],
      },
    },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "46%" } },
    markers: { size: kind === "area" ? 3 : 0, strokeWidth: 0, hover: { size: 5 } },
    dataLabels: { enabled: false },
    grid: {
      borderColor: "#E5E7EB",
      strokeDashArray: 3,
      padding: { left: 4, right: 4, top: -8 },
    },
    legend: {
      show: series.length > 1,
      position: "top",
      horizontalAlign: "left",
      fontSize: "12px",
      itemMargin: { horizontal: 12 },
      markers: { size: 7 },
    },
    xaxis: {
      categories: points.map((point) => point.label),
      labels: {
        style: { colors: "#64748B", fontSize: "10px" },
        rotate: points.length > 12 ? -40 : 0,
        hideOverlappingLabels: true,
        trim: true,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
    },
    yaxis: mixed
      ? series.map((item, index) =>
          item.line
            ? {
                seriesName: item.name,
                opposite: true,
                min: 0,
                labels: {
                  formatter: (value: number) =>
                    (item.format ?? valueFormatter)(Math.max(0, value)),
                  style: AXIS_STYLE,
                },
              }
            : index === series.findIndex((s) => !s.line)
              ? {
                  seriesName: item.name,
                  min: 0,
                  max: Math.max(4, Math.ceil(primaryMax * 1.25)),
                  tickAmount: 4,
                  forceNiceScale: true,
                  labels: {
                    formatter: (value: number) => String(Math.round(value)),
                    style: AXIS_STYLE,
                  },
                }
              : { seriesName: primary[0]?.name ?? item.name, show: false },
        )
      : {
          min: 0,
          max: Math.max(4, Math.ceil(primaryMax * 1.25)),
          tickAmount: 4,
          forceNiceScale: true,
          labels: {
            formatter: (value: number) => valueFormatter(Math.max(0, value)),
            style: AXIS_STYLE,
          },
        },
    tooltip: {
      ...TOOLTIP,
      shared: true,
      intersect: false,
      y: {
        formatter: (value: number, { seriesIndex }: { seriesIndex: number }) =>
          (series[seriesIndex]?.format ?? valueFormatter)(value),
      },
    },
  };

  return (
    <Chart
      options={options}
      series={chartSeries as ApexAxisChartSeries}
      type={mixed ? "line" : kind}
      height={height}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Donut                                                              */
/* ------------------------------------------------------------------ */

export type DonutSlice = { label: string; value: number; color: string };

export function DonutChart({
  slices,
  centerLabel,
  centerValue,
  height = 250,
  emptyMessage = "No data yet.",
  valueSuffix = "",
}: {
  slices: DonutSlice[];
  centerLabel: string;
  centerValue?: string;
  height?: number;
  emptyMessage?: string;
  valueSuffix?: string;
}) {
  const visible = slices.filter((slice) => slice.value > 0);
  const total = visible.reduce((sum, slice) => sum + slice.value, 0);
  if (total === 0) return <ChartEmpty message={emptyMessage} />;

  const options: ApexOptions = {
    chart: { type: "donut", fontFamily: "inherit", toolbar: { show: false } },
    labels: visible.map((slice) => slice.label),
    colors: visible.map((slice) => slice.color),
    stroke: { width: 3, colors: ["#ffffff"] },
    dataLabels: { enabled: false },
    legend: { position: "bottom", fontSize: "12px", fontWeight: 500, markers: { size: 6 } },
    plotOptions: {
      pie: {
        donut: {
          size: "70%",
          labels: {
            show: true,
            name: { fontSize: "12px", color: "#64748B" },
            value: {
              fontSize: "22px",
              fontWeight: 700,
              color: "#0F172A",
              formatter: (val: string) => `${val}${valueSuffix}`,
            },
            total: {
              show: true,
              label: centerLabel,
              fontSize: "12px",
              color: "#64748B",
              formatter: () => centerValue ?? String(total),
            },
          },
        },
      },
    },
    tooltip: { ...TOOLTIP, y: { formatter: (val: number) => `${val}${valueSuffix}` } },
  };

  return (
    <Chart
      options={options}
      series={visible.map((slice) => slice.value)}
      type="donut"
      height={height}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Radial gauge (single or multi)                                     */
/* ------------------------------------------------------------------ */

export function RadialGauge({
  items,
  height = 260,
  centerLabel,
}: {
  items: { label: string; value: number; color: string }[];
  height?: number;
  centerLabel: string;
}) {
  const options: ApexOptions = {
    chart: { type: "radialBar", fontFamily: "inherit" },
    colors: items.map((item) => item.color),
    labels: items.map((item) => item.label),
    plotOptions: {
      radialBar: {
        hollow: { size: items.length > 1 ? "38%" : "62%" },
        track: { background: "#EEF2F7" },
        dataLabels: {
          name: { fontSize: "12px", color: "#64748B" },
          value: {
            fontSize: "22px",
            fontWeight: 700,
            color: "#0F172A",
            formatter: (val: number) => `${val}%`,
          },
          total: {
            show: items.length > 1,
            label: centerLabel,
            fontSize: "12px",
            color: "#64748B",
            formatter: () =>
              `${Math.round(items.reduce((sum, item) => sum + item.value, 0) / (items.length || 1))}%`,
          },
        },
      },
    },
    stroke: { lineCap: "round" },
    legend: {
      show: items.length > 1,
      position: "bottom",
      fontSize: "12px",
      markers: { size: 6 },
    },
  };

  return (
    <Chart
      options={options}
      series={items.map((item) => Math.min(100, Math.max(0, item.value)))}
      type="radialBar"
      height={height}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Ranked bar list (lightweight, no canvas)                           */
/* ------------------------------------------------------------------ */

export type BarListRow = {
  label: string;
  value: number;
  color?: string;
  hint?: string;
};

export function BarList({
  rows,
  color = CHART_COLORS.brand,
  formatter = (value: number) => value.toLocaleString(),
  emptyMessage = "No data yet.",
  showShare = false,
}: {
  rows: BarListRow[];
  color?: string;
  formatter?: (value: number) => string;
  emptyMessage?: string;
  showShare?: boolean;
}) {
  const max = Math.max(...rows.map((row) => row.value), 0);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (!rows.length || max === 0) return <ChartEmpty message={emptyMessage} />;

  return (
    <ul className="flex flex-1 flex-col justify-center gap-3.5">
      {rows.map((row, index) => {
        const width = Math.max(3, (row.value / max) * 100);
        return (
          <li key={`${row.label}-${index}`}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-[13px] font-medium text-text-primary dark:text-slate-200">
                {row.label}
              </span>
              <span className="shrink-0 text-[13px] font-semibold text-text-primary dark:text-white">
                {formatter(row.value)}
                {showShare && total > 0 ? (
                  <span className="ml-1.5 text-[11px] font-medium text-text-secondary">
                    {Math.round((row.value / total) * 100)}%
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface dark:bg-slate-800">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${width}%`, backgroundColor: row.color ?? color }}
              />
            </div>
            {row.hint ? (
              <p className="mt-1 text-[11px] text-text-secondary">{row.hint}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

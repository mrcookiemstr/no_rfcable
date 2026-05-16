import type { TooltipProps } from "recharts";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDbTick, formatMetreTick } from "../lib/chartAxis.ts";

const tooltipStyle = {
  background: "var(--surface)",
  border: `1px solid var(--border)`,
  borderRadius: 8,
  color: "var(--text)",
} as const;

export type AxisTicks = { lengthM: number[]; lossDb: number[] };

export type ChartDatum = {
  lengthM: number;
  lossDb: number;
  lossDbCompare?: number;
};

export type ChartUiLabels = {
  caption: string;
  axisLength: string;
  axisLoss: string;
  tooltipLength: (v: string | number) => string;
  refYourLength: string;
  legendPrimary: string;
  legendCompare?: string;
};

type CompareTooltipExtra = {
  tooltipLength: (v: string | number) => string;
};

function CompareChartTooltip({
  active,
  payload,
  label,
  tooltipLength,
}: TooltipProps<number, string> & CompareTooltipExtra) {
  if (!active || !payload?.length) return null;
  const lenLabel = label != null ? tooltipLength(label) : "";
  const rows = payload
    .filter((p) => p.value != null && Number.isFinite(Number(p.value)))
    .map((p) => ({
      key: String(p.dataKey ?? p.name ?? ""),
      name: p.name ?? "",
      color: p.color ?? "var(--text)",
      db: Number(Number(p.value).toFixed(2)),
    }));
  if (!rows.length) return null;

  return (
    <div style={{ ...tooltipStyle, padding: "8px 10px", fontSize: 12 }}>
      <div style={{ fontWeight: 600, marginBottom: 6, color: "var(--text)" }}>
        {lenLabel}
      </div>
      {rows.map((r) => (
        <div
          key={r.key}
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            marginTop: 4,
            lineHeight: 1.35,
          }}
        >
          <span style={{ color: r.color, fontWeight: 600, maxWidth: "14rem" }}>
            {r.name}
          </span>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              whiteSpace: "nowrap",
            }}
          >
            {r.db} dB
          </span>
        </div>
      ))}
    </div>
  );
}

export function LossChart({
  chartData,
  chartKey,
  inputLengthM,
  axisTicks,
  compareMode,
  ui,
}: {
  chartData: ChartDatum[];
  chartKey: string;
  inputLengthM: number;
  axisTicks: AxisTicks;
  compareMode: boolean;
  ui: ChartUiLabels;
}) {
  const x0 = chartData[0]!.lengthM;
  const x1 = chartData[chartData.length - 1]!.lengthM;
  const lossTop = axisTicks.lossDb.at(-1) ?? "auto";
  const gradientId = (chartKey.replace(/[^a-zA-Z0-9_-]/g, "_") || "chart").slice(
    0,
    96
  );

  return (
    <>
      <p className="chart-caption">{ui.caption}</p>
      <div className={compareMode ? "chart-wrap chart-wrap--compare" : "chart-wrap"}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            key={chartKey}
            data={chartData}
            margin={{
              top: 28,
              right: 14,
              left: 4,
              bottom: compareMode ? 46 : 20,
            }}
          >
            <defs>
              <linearGradient
                id={`lossFillPrimary-${gradientId}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="var(--accent)"
                  stopOpacity={0.35}
                />
                <stop
                  offset="100%"
                  stopColor="var(--accent)"
                  stopOpacity={0}
                />
              </linearGradient>
              <linearGradient
                id={`lossFillCompare-${gradientId}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="var(--chart-series-b)"
                  stopOpacity={0.3}
                />
                <stop
                  offset="100%"
                  stopColor="var(--chart-series-b)"
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 6"
              stroke="var(--border)"
              vertical={false}
            />
            <XAxis
              dataKey="lengthM"
              type="number"
              scale="linear"
              allowDecimals={false}
              tickCount={0}
              domain={[x0, x1]}
              ticks={axisTicks.lengthM}
              interval={0}
              tickFormatter={formatMetreTick}
              stroke="var(--muted)"
              tick={{ fontSize: 11 }}
              label={{
                value: ui.axisLength,
                position: "insideBottom",
                offset: -2,
                fill: "var(--muted)",
                fontSize: 11,
              }}
            />
            <YAxis
              type="number"
              scale="linear"
              tickCount={0}
              domain={[0, lossTop]}
              ticks={axisTicks.lossDb}
              interval={0}
              tickFormatter={(v) =>
                Number(v) === 0 ? "" : formatDbTick(v)
              }
              stroke="var(--muted)"
              tick={{ fontSize: 11 }}
              width={44}
              label={{
                value: ui.axisLoss,
                angle: -90,
                position: "insideLeft",
                fill: "var(--muted)",
                fontSize: 11,
              }}
            />
            {compareMode ? (
              <Tooltip
                cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                content={
                  <CompareChartTooltip tooltipLength={ui.tooltipLength} />
                }
              />
            ) : (
              <Tooltip
                cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                contentStyle={tooltipStyle}
                formatter={(value: number, name: string) => [
                  `${Number(value).toFixed(2)} dB`,
                  name,
                ]}
                labelFormatter={ui.tooltipLength}
              />
            )}
            {compareMode && (
              <Legend
                verticalAlign="bottom"
                align="center"
                iconType="plainline"
                iconSize={14}
                wrapperStyle={{
                  fontSize: 12,
                  paddingTop: 10,
                  width: "100%",
                  lineHeight: 1.35,
                }}
                formatter={(value) => (
                  <span
                    className="chart-legend-label"
                    style={{ color: "var(--text)" }}
                    title={value}
                  >
                    {value}
                  </span>
                )}
              />
            )}
            {compareMode && (
              <Area
                type="monotone"
                dataKey="lossDbCompare"
                name={ui.legendCompare}
                stroke="var(--chart-series-b)"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill={`url(#lossFillCompare-${gradientId})`}
                isAnimationActive={false}
              />
            )}
            <Area
              type="monotone"
              dataKey="lossDb"
              name={ui.legendPrimary}
              stroke="var(--accent)"
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={`url(#lossFillPrimary-${gradientId})`}
              isAnimationActive={false}
            />
            <ReferenceLine
              x={inputLengthM}
              stroke="var(--good)"
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
              label={{
                value: ui.refYourLength,
                position: "insideTop",
                fill: "var(--good)",
                fontSize: 11,
                fontWeight: 600,
                dx: 6,
                dy: 4,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

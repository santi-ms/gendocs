/**
 * Minimal SVG line chart for the Usage page. Renders a polyline with a soft
 * area fill underneath. Plays well with SSR — no JS hydration required.
 */

interface UsageChartProps {
  values: number[];
  height?: number;
  yTickCount?: number;
  formatTick?: (v: number) => string;
}

const PADDING_X = 40;
const PADDING_TOP = 16;
const PADDING_BOTTOM = 24;

export function UsageChart({
  values,
  height = 280,
  yTickCount = 5,
  formatTick = (v) => formatK(v),
}: UsageChartProps) {
  if (values.length === 0) return null;

  const width = 1000; // viewBox; scales fluidly via CSS
  const max = Math.max(...values);
  // Round max up to a nice tick value
  const niceMax = niceCeil(max);

  const innerW = width - PADDING_X - PADDING_X;
  const innerH = height - PADDING_TOP - PADDING_BOTTOM;

  const stepX = values.length > 1 ? innerW / (values.length - 1) : 0;
  const points = values.map((v, i) => {
    const x = PADDING_X + i * stepX;
    const y = PADDING_TOP + innerH - (v / niceMax) * innerH;
    return [x, y] as const;
  });

  const linePath = points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points.at(-1)![0]} ${PADDING_TOP + innerH} L ${points[0]![0]} ${PADDING_TOP + innerH} Z`
      : "";

  const yTicks = Array.from({ length: yTickCount + 1 }, (_, i) => (niceMax * i) / yTickCount);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Daily token usage line chart"
      className="h-[280px] w-full"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="usage-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.25" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Y-axis grid + labels */}
      {yTicks.map((v, i) => {
        const y = PADDING_TOP + innerH - (v / niceMax) * innerH;
        return (
          <g key={i}>
            <line
              x1={PADDING_X}
              x2={width - PADDING_X}
              y1={y}
              y2={y}
              stroke="var(--color-border)"
              strokeOpacity={i === 0 ? 1 : 0.4}
              strokeDasharray={i === 0 ? "0" : "2 4"}
            />
            <text
              x={PADDING_X - 8}
              y={y + 4}
              fontSize="11"
              fontFamily="var(--font-mono)"
              fill="var(--color-muted)"
              textAnchor="end"
            >
              {formatTick(v)}
            </text>
          </g>
        );
      })}

      {/* Area + line */}
      <path d={areaPath} fill="url(#usage-area)" />
      <path
        d={linePath}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Last-point dot */}
      {points.length > 0 && (
        <circle
          cx={points.at(-1)![0]}
          cy={points.at(-1)![1]}
          r="3.5"
          fill="var(--color-accent)"
        />
      )}
    </svg>
  );
}

function formatK(v: number) {
  if (v >= 1000) return `${(v / 1000).toFixed(0)}k`;
  return v.toString();
}

function niceCeil(v: number) {
  if (v <= 0) return 1;
  const exp = Math.floor(Math.log10(v));
  const base = Math.pow(10, exp);
  const n = v / base;
  let nice;
  if (n <= 1) nice = 1;
  else if (n <= 2) nice = 2;
  else if (n <= 5) nice = 5;
  else nice = 10;
  return nice * base;
}

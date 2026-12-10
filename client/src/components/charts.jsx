import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { pct } from '../lib/format';

const axisStyle = { fontSize: 11, fill: 'var(--muted)' };
const gridColor = 'color-mix(in srgb, var(--muted) 22%, transparent)';

const tooltipStyle = {
  background: 'var(--panel)',
  border: '1px solid var(--panel-border)',
  borderRadius: 12,
  fontSize: 12,
  color: 'var(--text)',
  boxShadow: 'var(--shadow)',
};

function ChartFrame({ height = 260, children }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyAttendanceChart({ data = [] }) {
  const chartData = data.map((entry) => ({
    label: entry.label,
    Attended: entry.attendedClasses,
    Missed: entry.missedClasses,
    percentage: entry.percentage,
  }));
  return (
    <ChartFrame>
      <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={2}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} />
        <YAxis tick={axisStyle} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: 'color-mix(in srgb, var(--accent) 10%, transparent)' }}
          formatter={(value, name) => [`${value} classes`, name]}
        />
        <Bar dataKey="Attended" stackId="a" fill="var(--good)" radius={[0, 0, 0, 0]} maxBarSize={38} />
        <Bar dataKey="Missed" stackId="a" fill="var(--bad)" radius={[6, 6, 0, 0]} maxBarSize={38} />
      </BarChart>
    </ChartFrame>
  );
}

export function MonthlyPercentageChart({ data = [], threshold = 75, projection = null }) {
  const chartData = data.map((entry) => ({ label: entry.label, percentage: entry.percentage }));
  if (projection?.available && projection.projectedNextMonthPercentage != null) {
    chartData.push({ label: 'Next (est.)', percentage: projection.projectedNextMonthPercentage, estimate: true });
  }
  return (
    <ChartFrame>
      <AreaChart data={chartData} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="pctFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.42} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} tick={axisStyle} tickLine={false} axisLine={false} unit="%" />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}%`, 'Attendance']} />
        <ReferenceLine y={threshold} stroke="var(--warn)" strokeDasharray="5 4" label={{ value: `${threshold}% rule`, position: 'insideTopRight', fill: 'var(--warn)', fontSize: 10 }} />
        <Area type="monotone" dataKey="percentage" stroke="var(--accent)" strokeWidth={2.4} fill="url(#pctFill)" dot={{ r: 3, strokeWidth: 2, fill: 'var(--panel)' }} activeDot={{ r: 5 }} />
      </AreaChart>
    </ChartFrame>
  );
}

export function SubjectBarChart({ subjects = [], threshold = 75 }) {
  const chartData = subjects
    .slice()
    .sort((a, b) => a.percentage - b.percentage)
    .map((subject) => ({
      name: subject.code || subject.name,
      fullName: subject.name,
      percentage: subject.percentage,
      tone: subject.percentage >= threshold + 10 ? 'var(--good)' : subject.percentage >= threshold ? 'var(--warn)' : 'var(--bad)',
    }));

  return (
    <ChartFrame height={Math.max(200, chartData.length * 42)}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 26, left: 4, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
        <XAxis type="number" domain={[0, 100]} tick={axisStyle} tickLine={false} axisLine={false} unit="%" />
        <YAxis type="category" dataKey="name" tick={axisStyle} tickLine={false} axisLine={false} width={78} />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(value, _name, payload) => [`${value}% · ${payload?.payload?.fullName || ''}`, 'Attendance']}
          cursor={{ fill: 'color-mix(in srgb, var(--accent) 8%, transparent)' }}
        />
        <ReferenceLine x={threshold} stroke="var(--warn)" strokeDasharray="5 4" />
        <Bar dataKey="percentage" radius={[0, 6, 6, 0]} maxBarSize={20}>
          {chartData.map((entry) => (
            <Cell key={entry.name} fill={entry.tone} />
          ))}
        </Bar>
      </BarChart>
    </ChartFrame>
  );
}

export function TrendChart({ monthly = [], projection = null, threshold = 75 }) {
  const data = monthly.map((entry) => ({ label: entry.label, actual: entry.percentage }));
  if (projection?.available) {
    data.push({ label: 'Next (est.)', estimate: projection.projectedNextMonthPercentage });
  }
  return (
    <ChartFrame height={230}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} tick={axisStyle} tickLine={false} axisLine={false} unit="%" />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}%`, 'Attendance']} />
        <ReferenceLine y={threshold} stroke="var(--warn)" strokeDasharray="5 4" />
        <Line type="monotone" dataKey="actual" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
        <Line
          type="monotone"
          dataKey="estimate"
          stroke="var(--accent-2)"
          strokeWidth={2}
          strokeDasharray="6 5"
          dot={{ r: 4, strokeDasharray: '0' }}
          connectNulls
        />
      </LineChart>
    </ChartFrame>
  );
}

export function SemesterChart({ semesters = [] }) {
  const data = semesters.map((entry) => ({
    label: `Sem ${entry.semester}`,
    percentage: entry.percentage,
  }));
  return (
    <ChartFrame height={210}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} tick={axisStyle} tickLine={false} axisLine={false} unit="%" />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}%`, 'Attendance']} />
        <Bar dataKey="percentage" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={44} />
      </BarChart>
    </ChartFrame>
  );
}

export { pct };

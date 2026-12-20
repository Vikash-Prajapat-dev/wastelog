"use client";

// The series colours are the legal bag colours, so they cannot be chosen for
// contrast. Each mark is outlined, named in a legend or on its axis, has a
// tooltip, and the same figures appear in a table on the page.
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface Series {
  code: string;
  label: string;
  colour: string;
}

/** Pale bags need a dark edge to show on white; the rest get a white gap. */
function edge(colour: string): string {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? "#4B5563" : "#FFFFFF";
}

const kg = (value: unknown) => `${Number(value).toFixed(1)} kg`;
const tick = { fontSize: 12, fill: "#4B5563" };

/** Kilograms per day or month, stacked by category. */
export function StackedChart({
  data,
  series,
}: {
  data: Array<Record<string, string | number>>;
  series: Series[];
}) {
  return (
    <>
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="#E5E7EB" />
        <XAxis dataKey="label" tick={tick} tickLine={false} minTickGap={12} />
        <YAxis tick={tick} tickLine={false} axisLine={false} width={40} unit="" />
        <Tooltip formatter={kg} />
        {series.map((item) => (
          <Bar
            key={item.code}
            dataKey={item.code}
            name={item.label}
            stackId="all"
            fill={item.colour}
            stroke={edge(item.colour)}
            strokeWidth={1}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
    {/* Drawn here so the names are in dark text and pale swatches have an edge. */}
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
      {series.map((item) => (
        <li key={item.code} className="flex items-center gap-1">
          <span
            aria-hidden
            className="inline-block size-3 border border-gray-600"
            style={{ backgroundColor: item.colour }}
          />
          {item.label}
        </li>
      ))}
    </ul>
    </>
  );
}

/** One bar per category, each labelled with its weight. */
export function SplitChart({ data }: { data: Array<{ label: string; colour: string; kg: number }> }) {
  return (
    <ResponsiveContainer width="100%" height={data.length * 40 + 8}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 72, bottom: 0, left: 0 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" tick={tick} tickLine={false} width={110} />
        <Tooltip formatter={kg} />
        <Bar dataKey="kg" name="kg" barSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((item) => (
            <Cell key={item.label} fill={item.colour} stroke={edge(item.colour)} />
          ))}
          <LabelList dataKey="kg" position="right" formatter={kg} fill="#111827" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

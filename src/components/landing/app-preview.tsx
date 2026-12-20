// A still picture of the entry screen and a month-by-month trend, drawn in HTML
// so the landing page needs no images or charting script.
const BAGS = [
  ["#FACC15", "#111827"],
  ["#DC2626", "#ffffff"],
  ["#F9FAFB", "#111827"],
  ["#2563EB", "#ffffff"],
] as const;
const TREND = [62, 55, 70, 66, 74, 68, 80, 77, 72, 84, 79, 88];

export function AppPreview({ label }: { label: string }) {
  return (
    <div role="img" aria-label={label} className="flex flex-col gap-3 rounded-xl bg-white p-4 text-gray-900">
      <div aria-hidden className="grid grid-cols-4 gap-2">
        {BAGS.map(([colour, text], index) => (
          <span
            key={colour}
            className="flex h-12 items-center justify-center rounded-md border border-gray-400 font-bold"
            style={{ backgroundColor: colour, color: text }}
          >
            {index === 1 ? "✓" : ""}
          </span>
        ))}
      </div>
      <div aria-hidden className="rounded-md bg-gray-100 p-2 text-right text-2xl font-semibold">
        1.25 kg
      </div>
      <div aria-hidden className="grid grid-cols-3 gap-1 text-center font-medium">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"].map((key) => (
          <span key={key} className="rounded border border-gray-300 py-1">
            {key}
          </span>
        ))}
      </div>
      <div aria-hidden className="flex h-16 items-end gap-1">
        {TREND.map((height, index) => (
          <span key={index} className="flex-1 rounded-t bg-teal-700" style={{ height: `${height}%` }} />
        ))}
      </div>
    </div>
  );
}

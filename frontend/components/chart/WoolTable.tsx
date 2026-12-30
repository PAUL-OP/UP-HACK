import type { Chart } from "@/lib/api";

// All visible text of this file. Can move to messages/ later.
const TEXT = {
  title: "Wool for each colour",
  colour: "Colour",
  knots: "Knots",
  percent: "%",
  kg: "kg",
  total: "Total",
  estimate: (kgPerSqm: number) => `estimate (assumes ${kgPerSqm} kg per square metre)`,
};

const toGrams = (kg: number) => Math.round(kg * 1000);
const showKg = (grams: number) => (grams / 1000).toFixed(3);

/** Knots and wool per colour. The total is always the sum of the rows. */
export function WoolTable({ chart }: { chart: Chart }) {
  const { colours } = chart;
  // Add whole grams, so the total matches the rows exactly as they are shown.
  const totalGrams = colours.reduce((sum, colour) => sum + toGrams(colour.wool_kg), 0);
  const totalKnots = colours.reduce((sum, colour) => sum + colour.knots, 0);

  return (
    <section className="space-y-2 pt-2">
      <h3 className="text-sm font-medium text-indigo-ink">{TEXT.title}</h3>
      <table className="w-full text-xs text-indigo-ink tabular-nums">
        <thead>
          <tr className="border-b border-indigo/20 text-slate-600">
            <th scope="col" className="py-1.5 text-left font-medium">{TEXT.colour}</th>
            <th scope="col" className="py-1.5 pl-2 text-right font-medium">{TEXT.knots}</th>
            <th scope="col" className="py-1.5 pl-2 text-right font-medium">{TEXT.percent}</th>
            <th scope="col" className="py-1.5 pl-2 text-right font-medium">{TEXT.kg}</th>
          </tr>
        </thead>
        <tbody>
          {colours.map((colour, index) => (
            <tr key={index} className="border-b border-indigo/10">
              <th scope="row" className="py-1.5 text-left font-normal">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-5 shrink-0 rounded border border-indigo/30"
                    style={{ backgroundColor: colour.hex }}
                  />
                  {colour.name}
                </span>
              </th>
              <td className="py-1.5 pl-2 text-right">{colour.knots.toLocaleString()}</td>
              <td className="py-1.5 pl-2 text-right">{colour.percent.toFixed(1)}</td>
              <td className="py-1.5 pl-2 text-right">{showKg(toGrams(colour.wool_kg))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <th scope="row" className="pt-2 text-left">{TEXT.total}</th>
            <td className="pt-2 pl-2 text-right">{totalKnots.toLocaleString()}</td>
            <td />
            <td className="pt-2 pl-2 text-right">{showKg(totalGrams)}</td>
          </tr>
        </tfoot>
      </table>
      {chart.is_estimate && (
        <p className="text-right text-xs text-slate-600">{TEXT.estimate(chart.wool_kg_per_sqm)}</p>
      )}
    </section>
  );
}

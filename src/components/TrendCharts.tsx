import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactRupiah, formatRupiah } from '../lib/shopeeParser';
import type { AnalyzedProduct } from '../types/shopee';

interface TrendChartsProps {
  items: AnalyzedProduct[];
}

export function TrendCharts({ items }: TrendChartsProps) {
  const topItems = [...items]
    .sort((a, b) => Math.max(b.currDailyGmv, b.lastDailyGmv) - Math.max(a.currDailyGmv, a.lastDailyGmv))
    .slice(0, 8)
    .map((item) => ({
      shortName: item.name.length > 22 ? `${item.name.slice(0, 22)}...` : item.name,
      fullName: item.name,
      sku: item.id,
      bulanLalu: Math.round(item.lastDailyGmv),
      bulanIni: Math.round(item.currDailyGmv),
    }));

  if (topItems.length === 0) return null;

  return (
    <section className="bg-white border border-zinc-200 rounded-xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-5">
        <div>
          <h3 className="text-base font-bold text-zinc-900">
            Perbandingan Run-Rate Harian Produk Teratas
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Rata-rata omzet per hari (IDR) pada 8 SKU terbesar bulan ini dibanding bulan lalu.
          </p>
        </div>
      </div>

      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={topItems} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
            <XAxis
              dataKey="shortName"
              tick={{ fill: '#52525B', fontSize: 11 }}
              axisLine={{ stroke: '#E4E4E7' }}
              tickLine={false}
              interval={0}
              angle={-15}
              textAnchor="end"
              height={54}
            />
            <YAxis
              tickFormatter={(val: number) => formatCompactRupiah(val)}
              tick={{ fill: '#52525B', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={72}
            />
            <Tooltip
              cursor={{ fill: '#FFF5F1' }}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E4E4E7',
                borderRadius: '8px',
                fontSize: '12px',
              }}
              formatter={(value: unknown, name: unknown) => [
                formatRupiah(Number(value || 0)),
                name === 'bulanIni' ? 'Omzet/Hr Bulan Ini' : 'Omzet/Hr Bulan Lalu',
              ]}
              labelFormatter={(_label: unknown, payload) => {
                const entry = payload?.[0]?.payload as { fullName?: string; sku?: string } | undefined;
                if (!entry) return '';
                return `${entry.sku} — ${entry.fullName}`;
              }}
            />
            <Legend
              formatter={(value: string) =>
                value === 'bulanIni' ? 'Omzet/Hr Bulan Ini' : 'Omzet/Hr Bulan Lalu'
              }
              wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
            />
            <Bar
              dataKey="bulanLalu"
              fill="#D4D4D8"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
            <Bar
              dataKey="bulanIni"
              fill="#EE4D2D"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

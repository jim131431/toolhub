"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function EquityCurve({
  points,
  domain,
}: {
  points: Array<{ time: string; equity: number }>;
  domain: [number, number];
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points}>
        <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} hide={points.length > 6} />
        <YAxis stroke="#64748b" tick={{ fontSize: 10 }} domain={domain} width={72} />
        <Tooltip contentStyle={{ background: "#111824", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }} />
        <Line type="monotone" dataKey="equity" stroke="#38BDF8" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePimStore } from '../store/usePimStore.tsx';

const TOOLTIP_STYLE = {
  borderRadius: '10px',
  border: '1px solid #E2E8F0',
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
  fontSize: '12px',
  color: '#102A43',
};

export const DashboardPage: React.FC = () => {
  const { state, activeEvent, activeParticipants, activePrizes, activeResults } = usePimStore();

  // Hide winner currently spinning on the reel so charts never leak premature results
  const visibleResults = useMemo(
    () => activeResults.filter((r) => r.id !== state.stageState.pendingWinnerResultId),
    [activeResults, state.stageState.pendingWinnerResultId],
  );

  const summary = useMemo(() => {
    const total = activeParticipants.length;
    const attended = activeParticipants.filter((p) => p.attended).length;
    const notAttended = total - attended;
    const tkoList = activeParticipants.filter((p) => p.category === 'TKO');
    const tko = tkoList.length;
    const magang = activeParticipants.filter((p) => p.category === 'MAGANG').length;
    const tkno = total - tko - magang;
    const tkoHatGiven = tkoList.filter((p) => p.hatDistributed).length;
    const tkoHatPending = tkoList.filter((p) => p.attended && !p.hatDistributed).length;
    const tkoNotArrived = Math.max(0, tko - tkoHatGiven - tkoHatPending);

    const totalQuota = activePrizes.reduce((acc, p) => acc + p.quota, 0);
    const confirmed = visibleResults.filter((r) => r.status === 'CONFIRMED').length;
    const pending = visibleResults.filter((r) => r.status === 'PENDING').length;
    const remaining = Math.max(0, totalQuota - confirmed - pending);

    const attendPct = total > 0 ? Math.round((attended / total) * 100) : 0;
    const drawPct = totalQuota > 0 ? Math.round(((confirmed + pending) / totalQuota) * 100) : 0;

    return {
      total,
      attended,
      notAttended,
      tko,
      tkno,
      magang,
      tkoHatGiven,
      tkoHatPending,
      tkoNotArrived,
      totalQuota,
      confirmed,
      pending,
      remaining,
      attendPct,
      drawPct,
    };
  }, [activeParticipants, activePrizes, visibleResults]);

  const attendanceDonut = useMemo(
    () => [
      { name: 'Hadir', value: summary.attended, color: '#10B981' },
      { name: 'Belum Hadir', value: summary.notAttended, color: '#E2E8F0' },
    ],
    [summary.attended, summary.notAttended],
  );

  const categoryDonut = useMemo(
    () => [
      { name: 'TKO', value: summary.tko, color: '#004B87' },
      { name: 'TKNO', value: summary.tkno, color: '#F7B928' },
      ...(summary.magang > 0 ? [{ name: 'Magang', value: summary.magang, color: '#34D399' }] : []),
    ],
    [summary.tko, summary.tkno, summary.magang],
  );

  const quotaDonut = useMemo(
    () => [
      { name: 'Terkonfirmasi', value: summary.confirmed, color: '#10B981' },
      { name: 'Pending', value: summary.pending, color: '#F7B928' },
      { name: 'Sisa Kuota', value: summary.remaining, color: '#CBD5E1' },
    ],
    [summary.confirmed, summary.pending, summary.remaining],
  );

  const unitChartData = useMemo(() => {
    const map = new Map<string, { hadir: number; belum: number }>();
    activeParticipants.forEach((p) => {
      const cur = map.get(p.unitKerja) || { hadir: 0, belum: 0 };
      if (p.attended) cur.hadir += 1;
      else cur.belum += 1;
      map.set(p.unitKerja, cur);
    });
    return Array.from(map.entries())
      .map(([unit, v]) => ({
        unit: unit.length > 18 ? `${unit.slice(0, 18)}…` : unit,
        hadir: v.hadir,
        belum: v.belum,
        total: v.hadir + v.belum,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [activeParticipants]);

  const prizeProgressData = useMemo(
    () =>
      activePrizes.map((p) => {
        const confirmed = visibleResults.filter((r) => r.prizeId === p.id && r.status === 'CONFIRMED').length;
        const pending = visibleResults.filter((r) => r.prizeId === p.id && r.status === 'PENDING').length;
        const sisa = Math.max(0, p.quota - confirmed - pending);
        return {
          name: p.productName.length > 16 ? `${p.productName.slice(0, 16)}…` : p.productName,
          Terkonfirmasi: confirmed,
          Pending: pending,
          Sisa: sisa,
        };
      }),
    [activePrizes, visibleResults],
  );

  const hatBarData = useMemo(
    () => [
      { name: 'Sudah Terima', jumlah: summary.tkoHatGiven, fill: '#0068AC' },
      { name: 'Hadir (Belum)', jumlah: summary.tkoHatPending, fill: '#F7B928' },
      { name: 'Belum Hadir', jumlah: summary.tkoNotArrived, fill: '#CBD5E1' },
    ],
    [summary.tkoHatGiven, summary.tkoHatPending, summary.tkoNotArrived],
  );

  const winnersByUnitData = useMemo(() => {
    const map = new Map<string, number>();
    visibleResults
      .filter((r) => r.status === 'CONFIRMED' || r.status === 'PENDING')
      .forEach((r) => {
        map.set(r.participantUnit, (map.get(r.participantUnit) || 0) + 1);
      });
    return Array.from(map.entries())
      .map(([unit, jumlah]) => ({
        unit: unit.length > 16 ? `${unit.slice(0, 16)}…` : unit,
        jumlah,
      }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 6);
  }, [visibleResults]);

  return (
    <div className="space-y-5">
      {/* Minimal Header */}
      <div className="border-b border-slate-200/80 pb-4">
        <div className="text-xs font-medium text-slate-500">
          PT Pupuk Iskandar Muda · {activeEvent.name}
        </div>
        <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[#102A43]">
          Dashboard Grafik
        </h1>
      </div>

      {/* Row 1: 3 Donut Charts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Kehadiran RFID */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-[#102A43]">Kehadiran Peserta (RFID)</h2>
          <div className="relative h-52 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={attendanceDonut}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {attendanceDonut.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-[#102A43] tabular-nums">
                {summary.attendPct}%
              </span>
              <span className="text-[11px] text-slate-500">Hadir</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-center gap-5 text-xs text-slate-600">
            {attendanceDonut.map((d) => (
              <div key={d.name} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: d.color }} />
                <span>{d.name}</span>
                <span className="font-mono font-semibold text-[#102A43] tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Komposisi Kategori */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-[#102A43]">Kategori Peserta</h2>
          <div className="relative h-52 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryDonut}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {categoryDonut.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-[#102A43] tabular-nums">
                {summary.total.toLocaleString('id-ID')}
              </span>
              <span className="text-[11px] text-slate-500">Peserta</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-center gap-5 text-xs text-slate-600">
            {categoryDonut.map((d) => (
              <div key={d.name} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: d.color }} />
                <span>{d.name}</span>
                <span className="font-mono font-semibold text-[#102A43] tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Progres Kuota Hadiah */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-[#102A43]">Status Kuota Hadiah</h2>
          <div className="relative h-52 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={quotaDonut}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {quotaDonut.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-[#102A43] tabular-nums">
                {summary.drawPct}%
              </span>
              <span className="text-[11px] text-slate-500">Terundi</span>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600">
            {quotaDonut.map((d) => (
              <div key={d.name} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: d.color }} />
                <span>{d.name}</span>
                <span className="font-mono font-semibold text-[#102A43] tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: 2 Wide Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Kehadiran per Unit Kerja */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-[#102A43] mb-4">
            Kehadiran Peserta per Unit Kerja
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={unitChartData} layout="vertical" margin={{ left: 6, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="unit"
                  width={130}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="hadir" name="Hadir" stackId="a" fill="#10B981" barSize={20} />
                <Bar dataKey="belum" name="Belum Hadir" stackId="a" fill="#CBD5E1" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Progres Undian per Kategori Hadiah */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-[#102A43] mb-4">
            Progres Undian per Kategori Hadiah
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={prizeProgressData} margin={{ top: 4, right: 16, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#334155' }}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={48}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Terkonfirmasi" stackId="p" fill="#004B87" barSize={26} />
                <Bar dataKey="Pending" stackId="p" fill="#F7B928" barSize={26} />
                <Bar dataKey="Sisa" stackId="p" fill="#E2E8F0" radius={[4, 4, 0, 0]} barSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: 2 Focused Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Distribusi Topi TKO */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-[#102A43] mb-4">Distribusi Topi TKO</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hatBarData} margin={{ top: 4, right: 16, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="jumlah" name="Peserta TKO" radius={[6, 6, 0, 0]} barSize={46}>
                  {hatBarData.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Sebaran Pemenang per Unit Kerja */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-[#102A43] mb-4">
            Sebaran Pemenang per Unit Kerja
          </h2>
          <div className="h-64">
            {winnersByUnitData.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">
                Belum ada data grafik pemenang
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={winnersByUnitData} margin={{ top: 4, right: 16, left: -12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="unit" tick={{ fontSize: 11, fill: '#334155' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="jumlah" name="Pemenang" fill="#0068AC" radius={[6, 6, 0, 0]} barSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

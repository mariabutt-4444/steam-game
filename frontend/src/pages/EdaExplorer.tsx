import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { StatsIndexItem, StatsTableResponse } from '../types';
import { useSound } from '../context/SoundContext';
import { CHART_COLORS, CHART_TOOLTIP_STYLE } from '../styles/chartTheme';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Download,
  Search,
  Sparkles,
  BarChart2,
  Table as TableIcon,
} from 'lucide-react';

export const EdaExplorer: React.FC = () => {
  const [tablesList, setTablesList] = useState<StatsIndexItem[]>([]);
  const [activeTable, setActiveTable] = useState<string>('summary_stats');
  const [currentTableData, setCurrentTableData] = useState<StatsTableResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [viewMode, setViewMode] = useState<'both' | 'table' | 'chart'>('both');

  const { playEdaTableTransition } = useSound();

  useEffect(() => {
    async function loadIndex() {
      try {
        const list = await api.getStatsIndex();
        setTablesList(list);
        if (list.length > 0) {
          setActiveTable(list[0].table_name);
        }
      } catch (err) {
        console.error('Failed to load EDA tables list', err);
      }
    }
    loadIndex();
  }, []);

  useEffect(() => {
    if (!activeTable) return;
    async function loadTable() {
      try {
        setLoading(true);
        const data = await api.getStatsTable(activeTable);
        setCurrentTableData(data);
        setSearchTerm('');
      } catch (err) {
        console.error(`Failed to load ${activeTable}`, err);
      } finally {
        setLoading(false);
      }
    }
    loadTable();
  }, [activeTable]);

  const handleSelectTable = (tableName: string) => {
    if (tableName === activeTable) return;
    setActiveTable(tableName);
    playEdaTableTransition();
  };

  const downloadCsv = () => {
    if (!currentTableData) return;
    const header = currentTableData.columns.join(',');
    const rows = currentTableData.rows.map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [header, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${currentTableData.table_name}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredRows =
    currentTableData?.rows.filter((row) =>
      row.some((cell) =>
        String(cell).toLowerCase().includes(searchTerm.toLowerCase().trim())
      )
    ) || [];

  const renderChart = () => {
    if (!currentTableData || currentTableData.rows.length === 0) return null;

    if (activeTable === 'genre_performance') {
      const chartData = currentTableData.rows.slice(0, 10).map((r) => ({
        genre: String(r[0]),
        avgOwners: Number(r[2]),
        reviewScore: Number(r[3]) * 100,
      }));
      return (
        <div className="h-72 my-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} opacity={0.6} />
              <XAxis
                dataKey="genre"
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
                interval={0}
                angle={-25}
                textAnchor="end"
                height={54}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <YAxis
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Bar
                dataKey="avgOwners"
                name="Avg Owners (Mid)"
                fill={CHART_COLORS.primary}
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (activeTable === 'price_band_distribution') {
      const chartData = currentTableData.rows.map((r) => ({
        band: String(r[0]),
        pctLow: Number(r[4]),
        pctMed: Number(r[5]),
        pctHigh: Number(r[6]),
      }));
      return (
        <div className="h-72 my-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} opacity={0.6} />
              <XAxis
                dataKey="band"
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <YAxis
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
                unit="%"
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ paddingTop: 10, fontSize: 12, color: '#A7C4B8' }} />
              <Bar dataKey="pctLow" name="Low Tier %" fill={CHART_COLORS.muted} stackId="a" />
              <Bar dataKey="pctMed" name="Medium Tier %" fill={CHART_COLORS.secondary} stackId="a" />
              <Bar
                dataKey="pctHigh"
                name="High Tier %"
                fill={CHART_COLORS.lime}
                stackId="a"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (activeTable === 'free_vs_paid') {
      const chartData = currentTableData.rows.map((r) => ({
        category: String(r[0]),
        avgOwners: Number(r[3]),
        medianOwners: Number(r[4]),
      }));
      return (
        <div className="h-72 my-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} opacity={0.6} />
              <XAxis
                dataKey="category"
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <YAxis
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ paddingTop: 10, fontSize: 12, color: '#A7C4B8' }} />
              <Bar
                dataKey="avgOwners"
                name="Avg Owners"
                fill={CHART_COLORS.primary}
                radius={[5, 5, 0, 0]}
              />
              <Bar
                dataKey="medianOwners"
                name="Median Owners"
                fill={CHART_COLORS.secondary}
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (activeTable === 'platform_support') {
      const chartData = currentTableData.rows.map((r) => ({
        platform: String(r[0]),
        games: Number(r[1]),
        pctHigh: Number(r[5]),
      }));
      return (
        <div className="h-72 my-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} opacity={0.6} />
              <XAxis
                dataKey="platform"
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
                interval={0}
                angle={-15}
                textAnchor="end"
                height={48}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <YAxis
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Bar
                dataKey="games"
                name="Total Titles"
                fill={CHART_COLORS.secondary}
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (activeTable === 'yearly_trends') {
      const chartData = currentTableData.rows.map((r) => ({
        year: String(r[0]),
        games: Number(r[1]),
        avgPrice: Number(r[2]),
        pctFree: Number(r[3]),
      }));
      return (
        <div className="h-72 my-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} opacity={0.6} />
              <XAxis
                dataKey="year"
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <YAxis
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Bar
                dataKey="games"
                name="Titles Released"
                fill={CHART_COLORS.primary}
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (activeTable === 'popularity_tier_distribution') {
      const chartData = currentTableData.rows.map((r) => ({
        tier: String(r[0]),
        count: Number(r[1]),
        pct: Number(r[2]),
      }));
      return (
        <div className="h-72 my-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} opacity={0.6} />
              <XAxis
                dataKey="tier"
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <YAxis
                stroke={CHART_COLORS.axis}
                tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
                axisLine={{ stroke: CHART_COLORS.grid }}
                tickLine={false}
              />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Bar
                dataKey="count"
                name="Games Count"
                fill={CHART_COLORS.lime}
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    return (
      <div className="p-4 em-card-elevated text-xs text-[#A7C4B8] text-center my-4">
        Visual representation ready in statistical table below.
      </div>
    );
  };

  const formatTableName = (name: string) =>
    name
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

  return (
    <div className="space-y-6">
      {/* Header and Table Tabs */}
      <div>
        <h1 className="page-title">Exploratory Data Analysis Explorer</h1>
        <p className="page-subtitle">
          Explore all 9 structured EDA tables with auto-generated statistical insights and interactive visualizations.
        </p>

        {/* Horizontal Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-3 pt-4 border-b border-[#294B42]">
          {tablesList.map((tab) => (
            <button
              key={tab.table_name}
              type="button"
              onClick={() => handleSelectTable(tab.table_name)}
              className={`em-pill-tab ${
                activeTable === tab.table_name ? 'em-pill-tab-active' : ''
              }`}
            >
              {formatTableName(tab.table_name)}
            </button>
          ))}
        </div>
      </div>

      {/* Main EDA Content Container */}
      <div className="em-card p-5 sm:p-6 space-y-6">
        {/* Insight Banner */}
        <div className="em-insight-banner">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-[#A3E635] shrink-0 mt-0.5" />
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
                Auto-Generated Finding
              </span>
              <p className="text-sm text-[#ECFDF5] font-medium mt-0.5">
                {currentTableData?.insight || 'Loading analysis insight...'}
              </p>
            </div>
          </div>
        </div>

        {/* Toolbar: Search, View Mode, Download CSV */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#76958A] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search table values..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="em-input em-input-with-icon"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 justify-between sm:justify-end">
            <div className="em-segmented">
              <button
                type="button"
                onClick={() => setViewMode('both')}
                className={`em-segmented-item ${
                  viewMode === 'both' ? 'em-segmented-item-active' : ''
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setViewMode('chart')}
                className={`em-segmented-item ${
                  viewMode === 'chart' ? 'em-segmented-item-active' : ''
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" /> Chart
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`em-segmented-item ${
                  viewMode === 'table' ? 'em-segmented-item-active' : ''
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" /> Table
              </button>
            </div>

            <button
              type="button"
              onClick={downloadCsv}
              className="em-btn-secondary"
            >
              <Download className="w-3.5 h-3.5 text-[#34D399]" /> Download CSV
            </button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="h-64 flex items-center justify-center">
            <div className="em-spinner h-9 w-9" aria-label="Loading table data" />
          </div>
        ) : (
          <>
            {(viewMode === 'both' || viewMode === 'chart') && renderChart()}

            {(viewMode === 'both' || viewMode === 'table') && (
              <div className="em-table-wrap">
                <table className="em-table">
                  <thead>
                    <tr>
                      {currentTableData?.columns.map((col) => (
                        <th key={col}>{col.replace(/_/g, ' ')}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {filteredRows.length > 0 ? (
                      filteredRows.map((row, idx) => (
                        <tr key={idx}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`whitespace-nowrap ${
                                cIdx === 0 ? 'text-[#ECFDF5] font-semibold font-sans' : ''
                              }`}
                            >
                              {typeof cell === 'number'
                                ? cell.toLocaleString(undefined, { maximumFractionDigits: 4 })
                                : String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={currentTableData?.columns.length || 1}
                          className="px-4 py-8 text-center text-[#76958A] font-sans"
                        >
                          No matching records found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

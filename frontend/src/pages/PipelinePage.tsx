import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { RejectedGameItem, PipelineRunResponse } from '../types';
import { useSound } from '../context/SoundContext';
import {
  Play,
  CheckCircle,
  AlertCircle,
  Database,
  ShieldAlert,
  Server,
  RefreshCw,
} from 'lucide-react';

export const PipelinePage: React.FC = () => {
  const [rejectedRows, setRejectedRows] = useState<RejectedGameItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiKey, setApiKey] = useState<string>('');
  const [source, setSource] = useState<'csv' | 'api'>('csv');
  const [running, setRunning] = useState<boolean>(false);
  const [runResult, setRunResult] = useState<PipelineRunResponse | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const { startProcessingPulse, stopProcessingPulse } = useSound();

  useEffect(() => {
    loadRejected();
    return () => {
      stopProcessingPulse();
    };
  }, [stopProcessingPulse]);

  const loadRejected = async () => {
    try {
      setLoading(true);
      const res = await api.getRejected();
      setRejectedRows(res);
    } catch (err) {
      console.error('Failed to load rejected rows', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRunPipeline = async () => {
    try {
      setRunning(true);
      setRunError(null);
      setRunResult(null);
      startProcessingPulse();
      const res = await api.runPipeline(apiKey, source);
      setRunResult(res);
      await loadRejected();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Pipeline execution failed';
      setRunError(message);
    } finally {
      stopProcessingPulse();
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="page-title">ETL Pipeline &amp; Data Quality Monitor</h1>
        <p className="page-subtitle">
          Monitor pipeline execution stages, review validation rejection reasons, or trigger an on-demand ETL ingestion run.
        </p>
      </div>

      {/* Trigger Pipeline Section */}
      <div className="em-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#ECFDF5] flex items-center gap-2">
            <Server className="w-4 h-4 text-[#34D399]" />
            Trigger Pipeline Run
          </h2>
          <span className="em-badge em-badge-primary font-mono">
            POST /api/pipeline/run
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div>
            <label
              htmlFor="etl-source"
              className="block text-xs font-semibold text-[#A7C4B8] mb-1.5"
            >
              Data Ingestion Source
            </label>
            <select
              id="etl-source"
              value={source}
              onChange={(e) => setSource(e.target.value as 'csv' | 'api')}
              className="em-select"
            >
              <option value="csv">Fallback / Benchmark Dataset (steam.csv)</option>
              <option value="api">Live SteamSpy &amp; Steam Store API (Throttled)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="etl-api-key"
              className="block text-xs font-semibold text-[#A7C4B8] mb-1.5"
            >
              Header API Key (X-API-Key)
            </label>
            <input
              id="etl-api-key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Enter pipeline API key"
              className="em-input font-mono"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={running}
              onClick={handleRunPipeline}
              className="em-btn-primary w-full py-2"
            >
              {running ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Ingesting &amp; Validating...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Run Ingestion Pipeline
                </>
              )}
            </button>
          </div>
        </div>

        {/* Success Banner */}
        {runResult && (
          <div className="em-alert-success text-xs space-y-3">
            <div className="font-bold flex items-center gap-1.5 text-sm">
              <CheckCircle className="w-4 h-4" /> Pipeline Run Succeeded
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              {[
                { label: 'Extracted', value: runResult.metrics.extracted },
                { label: 'Transformed', value: runResult.metrics.transformed },
                { label: 'Valid', value: runResult.metrics.valid },
                { label: 'Rejected', value: runResult.metrics.rejected },
                { label: 'Loaded', value: runResult.metrics.loaded },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="p-2.5 rounded-lg bg-[#102320] border border-[#294B42]"
                >
                  <span className="text-[10px] uppercase font-bold text-[#76958A]">
                    {metric.label}
                  </span>
                  <p className="text-base font-extrabold text-[#ECFDF5] mt-0.5 tabular-nums">
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error Banner */}
        {runError && (
          <div className="em-alert-error text-xs flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="text-[#ECFDF5]">{runError}</span>
          </div>
        )}
      </div>

      {/* Stage Flow Indicator Card */}
      <div className="em-card p-6">
        <h2 className="text-base font-bold text-[#ECFDF5] mb-4 flex items-center gap-2">
          <Database className="w-4 h-4 text-[#2DD4BF]" />
          End-to-End Pipeline Architecture Audit
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="em-card-elevated p-4">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#34D399]">
              Stage 1: Extract
            </span>
            <p className="font-bold text-[#ECFDF5] mt-1 font-mono">extract.py</p>
            <p className="text-[#A7C4B8] mt-1.5 leading-relaxed">
              SteamSpy + Store API with exponential retries and raw disk caching.
            </p>
          </div>

          <div className="em-card-elevated p-4">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#2DD4BF]">
              Stage 2: Transform
            </span>
            <p className="font-bold text-[#ECFDF5] mt-1 font-mono">transform.py</p>
            <p className="text-[#A7C4B8] mt-1.5 leading-relaxed">
              Pandas parsing: owners_min/max/mid, popularity_tier, binary flags, guarded review score.
            </p>
          </div>

          <div className="em-card-elevated p-4">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#A3E635]">
              Stage 3: Validate
            </span>
            <p className="font-bold text-[#ECFDF5] mt-1 font-mono">validate.py</p>
            <p className="text-[#A7C4B8] mt-1.5 leading-relaxed">
              Pydantic v2 Game model constraints. Failures audited in dead-letter table.
            </p>
          </div>

          <div className="em-card-elevated p-4">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#4ADE80]">
              Stage 4: Load &amp; EDA
            </span>
            <p className="font-bold text-[#ECFDF5] mt-1 font-mono">load.py &amp; analysis.py</p>
            <p className="text-[#A7C4B8] mt-1.5 leading-relaxed">
              SQLAlchemy 2.0 schema (games, genres M2M, rejected_games, eda_tables).
            </p>
          </div>
        </div>
      </div>

      {/* Dead-Letter Table: Rejected Games */}
      <div className="em-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#ECFDF5] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FBBF24]" />
              Rejected Games Dead-Letter Store ({rejectedRows.length})
            </h2>
            <p className="text-xs text-[#A7C4B8] mt-0.5">
              Strict audit log: Invalid rows are not silently dropped, but persisted with exact validation failure reasons.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="h-32 flex items-center justify-center">
            <div className="em-spinner h-7 w-7" aria-label="Loading rejected rows" />
          </div>
        ) : rejectedRows.length === 0 ? (
          <div className="p-8 text-center bg-[#102320] rounded-xl border border-dashed border-[#294B42] text-xs text-[#A7C4B8]">
            <CheckCircle className="w-8 h-8 text-[#4ADE80] mx-auto mb-2 opacity-90" />
            <p className="font-bold text-[#ECFDF5]">Zero Validation Rejections</p>
            <p className="mt-1">
              All extracted game rows strictly satisfied Pydantic v2 Game model constraints.
            </p>
          </div>
        ) : (
          <div className="em-table-wrap">
            <table className="em-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>App ID</th>
                  <th>Rejection Reason</th>
                  <th>Raw Record Snippet</th>
                </tr>
              </thead>
              <tbody>
                {rejectedRows.map((item) => (
                  <tr key={item.id}>
                    <td className="font-mono tabular-nums">{item.id}</td>
                    <td className="font-mono tabular-nums">{item.appid ?? 'N/A'}</td>
                    <td className="text-[#FB7185] font-medium">{item.rejection_reason}</td>
                    <td className="font-mono text-[11px] text-[#76958A] max-w-md truncate">
                      {item.raw_record}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

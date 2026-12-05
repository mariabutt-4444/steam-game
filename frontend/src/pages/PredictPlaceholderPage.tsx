import React, { useState } from 'react';
import { api } from '../api';
import { PredictResponse } from '../types';
import { useSound } from '../context/SoundContext';
import {
  Sparkles,
  Lock,
  Info,
  Sliders,
  Calendar,
  DollarSign,
  Tag,
  Monitor,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const PLATFORM_OPTIONS = [
  { id: 'windows', label: 'Windows' },
  { id: 'mac', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
];

export const PredictPlaceholderPage: React.FC = () => {
  const [price, setPrice] = useState<number>(14.99);
  const [releaseMonth, setReleaseMonth] = useState<number>(10);
  const [genre, setGenre] = useState<string>('Action;Indie');
  const [platforms, setPlatforms] = useState<string[]>(['windows', 'mac', 'linux']);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [prediction, setPrediction] = useState<PredictResponse | null>(null);
  const [predictError, setPredictError] = useState<string | null>(null);

  const { playSuccessChime } = useSound();

  const togglePlatform = (platformId: string) => {
    setPlatforms((prev) =>
      prev.includes(platformId)
        ? prev.filter((p) => p !== platformId)
        : [...prev, platformId]
    );
  };

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setPredictError(null);
      setPrediction(null);

      const res = await api.predictPopularity({
        price,
        release_month: releaseMonth,
        genres: genre,
        platforms,
      });

      setPrediction(res);
      playSuccessChime();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Prediction endpoint is not yet available (Stage 2).';
      setPredictError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Title & Stage 2 Status */}
      <div className="em-hero-banner flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative z-10">
          <div className="em-badge em-badge-warning mb-2.5">
            <Lock className="w-3 h-3" /> Coming in Project 2
          </div>
          <h1 className="page-title">Pre-Launch Popularity Tier Predictor</h1>
          <p className="text-xs text-[#A7C4B8] mt-1.5 max-w-xl leading-relaxed">
            This simulator form is designed to plug seamlessly into the upcoming{' '}
            <code className="text-[#A3E635] font-mono bg-[#0B1716] px-1.5 py-0.5 rounded border border-[#294B42]">
              /api/predict
            </code>{' '}
            endpoint (Stage 2: scikit-learn Pipeline with ColumnTransformer &amp; GridSearchCV).
          </p>
        </div>

        <div className="relative z-10 shrink-0">
          <span className="text-xs font-mono bg-[#102320] px-3 py-1.5 rounded-lg border border-[#294B42] text-[#A7C4B8] inline-block">
            HTTP 501 Not Implemented
          </span>
        </div>
      </div>

      {/* Simulator Form */}
      <form onSubmit={handlePredict} className="em-card p-6 sm:p-8 space-y-6">
        {/* Architectural Note Box */}
        <div className="em-insight-banner text-xs flex items-start gap-3">
          <Info className="w-5 h-5 shrink-0 text-[#34D399] mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-[#ECFDF5]">Zero Restructuring Guarantee:</p>
            <p className="text-[#A7C4B8] leading-relaxed">
              Pre-launch features (Price, Genres, Supported Platforms, Release Month, Age Rating,
              Achievements) are strictly isolated from post-launch outcomes (Ratings, Review Scores, Playtime).
              When Stage 2 is delivered, wiring this interface to the real ML model requires zero structural changes.
            </p>
          </div>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="predict-price"
              className="text-xs font-bold text-[#ECFDF5] uppercase tracking-wider mb-2 flex items-center gap-1.5"
            >
              <DollarSign className="w-4 h-4 text-[#34D399]" />
              Proposed Launch Price (USD)
            </label>
            <input
              id="predict-price"
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="em-input font-mono text-sm py-2.5 px-3.5 tabular-nums"
            />
            <span className="text-[11px] text-[#76958A] mt-1.5 block">
              Tested sweet spot: $0.00 (F2P) to $29.99
            </span>
          </div>

          <div>
            <label
              htmlFor="predict-month"
              className="text-xs font-bold text-[#ECFDF5] uppercase tracking-wider mb-2 flex items-center gap-1.5"
            >
              <Calendar className="w-4 h-4 text-[#2DD4BF]" />
              Planned Release Month
            </label>
            <select
              id="predict-month"
              value={releaseMonth}
              onChange={(e) => setReleaseMonth(Number(e.target.value))}
              className="em-select text-sm py-2.5 px-3.5"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="predict-genre"
              className="text-xs font-bold text-[#ECFDF5] uppercase tracking-wider mb-2 flex items-center gap-1.5"
            >
              <Tag className="w-4 h-4 text-[#A3E635]" />
              Primary Game Genres
            </label>
            <input
              id="predict-genre"
              type="text"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="em-input text-sm py-2.5 px-3.5"
            />
            <span className="text-[11px] text-[#76958A] mt-1.5 block">
              Multi-hot encoded via ColumnTransformer in Stage 2
            </span>
          </div>

          <div>
            <span className="text-xs font-bold text-[#ECFDF5] uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Monitor className="w-4 h-4 text-[#FBBF24]" />
              Target Platforms
            </span>
            <div className="flex flex-wrap gap-4 pt-2">
              {PLATFORM_OPTIONS.map((platform) => {
                const checked = platforms.includes(platform.id);
                return (
                  <label
                    key={platform.id}
                    className="flex items-center gap-2 text-xs font-medium text-[#A7C4B8] cursor-pointer hover:text-[#ECFDF5]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePlatform(platform.id)}
                      className="h-4 w-4 rounded border-[#294B42] bg-[#0B1716] accent-[#34D399]"
                    />
                    {platform.label}
                  </label>
                );
              })}
            </div>
            <span className="text-[11px] text-[#76958A] mt-2 block">
              Cross-platform titles increase High tier probability by 2.5x
            </span>
          </div>
        </div>

        {/* Success Result (only rendered on real 2xx API response) */}
        {prediction && (
          <div className="em-alert-success text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-sm">
              <CheckCircle className="w-4 h-4" />
              Predicted Popularity Tier: {prediction.predicted_tier}
            </div>
            {typeof prediction.confidence === 'number' && (
              <p className="text-[#ECFDF5] tabular-nums">
                Model confidence: {(prediction.confidence * 100).toFixed(1)}%
              </p>
            )}
          </div>
        )}

        {/* Stage 1 HTTP 501 / Error Banner */}
        {predictError && (
          <div className="em-alert-warning text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Stage 2 Endpoint Pending</p>
              <p className="text-[#ECFDF5]/90 mt-0.5">{predictError}</p>
            </div>
          </div>
        )}

        {/* Action Row */}
        <div className="pt-4 border-t border-[#294B42] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="text-xs text-[#A7C4B8] flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-[#34D399] shrink-0" />
            Class targets: Low (&le;20k), Medium (20k-200k), High (&gt;200k)
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="em-btn-primary w-full sm:w-auto"
          >
            {submitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Running Inference...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Run Inference (Stage 2)
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

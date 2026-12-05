import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { GameDetail, PaginatedGames } from '../types';
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Star,
} from 'lucide-react';

export const GamesBrowser: React.FC = () => {
  const [gamesData, setGamesData] = useState<PaginatedGames | null>(null);
  const [genres, setGenres] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [search, setSearch] = useState<string>('');
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [selectedTier, setSelectedTier] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [pageSize] = useState<number>(15);

  const [selectedAppid, setSelectedAppid] = useState<number | null>(null);
  const [detailGame, setDetailGame] = useState<GameDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);

  useEffect(() => {
    async function loadGenres() {
      try {
        const list = await api.getGenres();
        setGenres(list);
      } catch (err) {
        console.error('Failed to load genres', err);
      }
    }
    loadGenres();
  }, []);

  useEffect(() => {
    async function fetchGames() {
      try {
        setLoading(true);
        const res = await api.getGames({
          search: search.trim() || undefined,
          genre: selectedGenre || undefined,
          tier: selectedTier || undefined,
          page,
          page_size: pageSize,
        });
        setGamesData(res);
      } catch (err) {
        console.error('Failed to load games', err);
      } finally {
        setLoading(false);
      }
    }
    fetchGames();
  }, [search, selectedGenre, selectedTier, page, pageSize]);

  useEffect(() => {
    if (selectedAppid === null) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDetail();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [selectedAppid]);

  const openDetail = async (appid: number) => {
    setSelectedAppid(appid);
    try {
      setDetailLoading(true);
      const detail = await api.getGameDetail(appid);
      setDetailGame(detail);
    } catch (err) {
      console.error('Failed to load game detail', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setSelectedAppid(null);
    setDetailGame(null);
  };

  const getTierBadgeClass = (tier: string) => {
    switch (tier) {
      case 'High':
        return 'em-badge em-badge-high';
      case 'Medium':
        return 'em-badge em-badge-medium';
      default:
        return 'em-badge em-badge-low';
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="page-title">Games Catalog Browser</h1>
        <p className="page-subtitle">
          Paginated exploration of validated games in the database with search and multi-criteria filters.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="em-card p-4 flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#76958A] absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search game, developer, publisher..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="em-input em-input-with-icon"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="w-full sm:w-44">
            <select
              aria-label="Filter by genre"
              value={selectedGenre}
              onChange={(e) => {
                setSelectedGenre(e.target.value);
                setPage(1);
              }}
              className="em-select"
            >
              <option value="">All Genres</option>
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-48">
            <select
              aria-label="Filter by popularity tier"
              value={selectedTier}
              onChange={(e) => {
                setSelectedTier(e.target.value);
                setPage(1);
              }}
              className="em-select"
            >
              <option value="">All Popularity Tiers</option>
              <option value="Low">Low (&le; 20,000)</option>
              <option value="Medium">Medium (20k - 200k)</option>
              <option value="High">High (&gt; 200,000)</option>
            </select>
          </div>

          {(search || selectedGenre || selectedTier) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedGenre('');
                setSelectedTier('');
                setPage(1);
              }}
              className="em-btn-ghost"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="em-card overflow-hidden">
        {loading ? (
          <div className="h-96 flex items-center justify-center">
            <div className="em-spinner h-9 w-9" aria-label="Loading games" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="em-table">
              <thead>
                <tr>
                  <th>App ID</th>
                  <th>Title</th>
                  <th>Year</th>
                  <th>Price</th>
                  <th>Popularity Tier</th>
                  <th>Estimated Owners</th>
                  <th>Review Score</th>
                  <th>Genres</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {gamesData && gamesData.items.length > 0 ? (
                  gamesData.items.map((game) => (
                    <tr
                      key={game.appid}
                      onClick={() => openDetail(game.appid)}
                      className="cursor-pointer"
                    >
                      <td className="font-mono text-[#76958A] tabular-nums">#{game.appid}</td>
                      <td className="font-semibold text-[#ECFDF5] max-w-xs truncate">
                        {game.name}
                      </td>
                      <td className="text-[#A7C4B8] tabular-nums">
                        {game.release_year || 'N/A'}
                      </td>
                      <td className="font-medium tabular-nums">
                        {game.is_free ? (
                          <span className="text-[#4ADE80] font-bold">Free</span>
                        ) : (
                          <span className="text-[#ECFDF5]">${game.price.toFixed(2)}</span>
                        )}
                      </td>
                      <td>
                        <span className={getTierBadgeClass(game.popularity_tier)}>
                          {game.popularity_tier}
                        </span>
                      </td>
                      <td className="font-mono text-[#A7C4B8] tabular-nums">{game.owners}</td>
                      <td>
                        <div className="flex items-center gap-1.5 font-semibold text-[#ECFDF5] tabular-nums">
                          <Star className="w-3.5 h-3.5 text-[#FBBF24] fill-[#FBBF24]" />
                          <span>{(game.review_score * 100).toFixed(0)}%</span>
                        </div>
                      </td>
                      <td className="text-[#A7C4B8] max-w-xs truncate">
                        {game.genres || 'N/A'}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetail(game.appid);
                          }}
                          className="em-btn-ghost"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="px-5 py-12 text-center text-[#76958A]">
                      No games match your criteria
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {gamesData && gamesData.total_pages > 1 && (
          <div className="p-4 border-t border-[#294B42] bg-[#102320] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#A7C4B8]">
            <div className="tabular-nums">
              Showing{' '}
              <span className="font-semibold text-[#ECFDF5]">
                {(page - 1) * pageSize + 1}
              </span>{' '}
              to{' '}
              <span className="font-semibold text-[#ECFDF5]">
                {Math.min(page * pageSize, gamesData.total)}
              </span>{' '}
              of{' '}
              <span className="font-semibold text-[#ECFDF5]">
                {gamesData.total}
              </span>{' '}
              titles
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="em-btn-secondary px-2 py-1.5"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 font-semibold text-[#ECFDF5] tabular-nums">
                Page {page} of {gamesData.total_pages}
              </span>
              <button
                type="button"
                disabled={page >= gamesData.total_pages}
                onClick={() => setPage((p) => Math.min(gamesData.total_pages, p + 1))}
                className="em-btn-secondary px-2 py-1.5"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Slide-Over Drawer */}
      {selectedAppid !== null && (
        <div
          className="em-drawer-backdrop"
          onClick={closeDetail}
          role="dialog"
          aria-modal="true"
          aria-label="Game details"
        >
          <div
            className="em-drawer-panel space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#294B42] pb-4">
              <div>
                <span className="text-xs font-mono text-[#34D399]">
                  AppID: {selectedAppid}
                </span>
                <h2 className="text-lg font-bold text-[#ECFDF5] mt-0.5">
                  {detailGame?.name || 'Loading Game...'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDetail}
                className="p-2 text-[#76958A] hover:text-[#ECFDF5] rounded-lg hover:bg-[#1B3933] transition-colors"
                aria-label="Close game detail drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading || !detailGame ? (
              <div className="h-64 flex items-center justify-center">
                <div className="em-spinner h-8 w-8" aria-label="Loading game detail" />
              </div>
            ) : (
              <div className="space-y-6 text-xs">
                {/* Meta stats badges */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 em-card-elevated">
                    <span className="text-[#76958A] block text-[10px] uppercase font-bold tracking-wider">
                      Popularity Tier
                    </span>
                    <span className={`mt-1.5 ${getTierBadgeClass(detailGame.popularity_tier)}`}>
                      {detailGame.popularity_tier}
                    </span>
                  </div>
                  <div className="p-3.5 em-card-elevated">
                    <span className="text-[#76958A] block text-[10px] uppercase font-bold tracking-wider">
                      Price
                    </span>
                    <span className="text-sm font-bold text-[#ECFDF5] mt-1.5 block tabular-nums">
                      {detailGame.is_free ? 'Free to Play' : `$${detailGame.price.toFixed(2)}`}
                    </span>
                  </div>
                </div>

                {/* Pre-launch Model Features Section */}
                <div>
                  <h3 className="font-bold uppercase tracking-wider text-[11px] mb-2.5 text-[#34D399]">
                    Pre-Launch Predictor Features (Stage 2/3 Inputs)
                  </h3>
                  <div className="em-card-elevated p-4 space-y-2.5">
                    <div className="flex justify-between gap-4 py-1 border-b border-[#294B42]">
                      <span className="text-[#A7C4B8]">Release Date</span>
                      <span className="font-medium text-[#ECFDF5] text-right">
                        {detailGame.release_date || 'N/A'} (Month: {detailGame.release_month})
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 py-1 border-b border-[#294B42]">
                      <span className="text-[#A7C4B8]">Developer</span>
                      <span className="font-medium text-[#ECFDF5] text-right">
                        {detailGame.developer || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 py-1 border-b border-[#294B42]">
                      <span className="text-[#A7C4B8]">Publisher</span>
                      <span className="font-medium text-[#ECFDF5] text-right">
                        {detailGame.publisher || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 py-1 border-b border-[#294B42]">
                      <span className="text-[#A7C4B8]">Supported Platforms</span>
                      <span className="font-medium text-[#ECFDF5] text-right">
                        {detailGame.platforms}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 py-1 border-b border-[#294B42]">
                      <span className="text-[#A7C4B8]">Required Age / Achievements</span>
                      <span className="font-medium text-[#ECFDF5] text-right tabular-nums">
                        Age: {detailGame.required_age}+ | Achievements: {detailGame.achievements}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 py-1">
                      <span className="text-[#A7C4B8]">Genres</span>
                      <span className="font-medium text-[#ECFDF5] text-right max-w-xs">
                        {detailGame.genres || 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Post-launch Outcomes Warning Section */}
                <div>
                  <div className="flex items-center gap-1.5 text-[#FBBF24] font-bold uppercase tracking-wider text-[11px] mb-2.5">
                    <Star className="w-3.5 h-3.5" />
                    Post-Launch Outcomes (Data Leakage - Excluded from ML)
                  </div>
                  <div className="em-alert-warning space-y-2 text-[#ECFDF5]">
                    <div className="flex justify-between gap-3">
                      <span className="text-[#A7C4B8]">Estimated Owners</span>
                      <span className="font-mono font-bold tabular-nums text-right">
                        {detailGame.owners} (Mid: {detailGame.owners_mid.toLocaleString()})
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#A7C4B8]">Ratings Ratio</span>
                      <span className="font-medium text-[#4ADE80] text-right tabular-nums">
                        {detailGame.positive_ratings.toLocaleString()} + /{' '}
                        {detailGame.negative_ratings.toLocaleString()} - (
                        {(detailGame.review_score * 100).toFixed(1)}%)
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#A7C4B8]">Average Forever Playtime</span>
                      <span className="font-medium text-right tabular-nums">
                        {detailGame.average_playtime} mins (Median: {detailGame.median_playtime}{' '}
                        mins)
                      </span>
                    </div>
                  </div>
                </div>

                {/* External Steam Store link */}
                <div className="pt-2">
                  <a
                    href={`https://store.steampowered.com/app/${detailGame.appid}`}
                    target="_blank"
                    rel="noreferrer"
                    className="em-btn-secondary w-full py-2.5"
                  >
                    Open on Steam Store <ExternalLink className="w-4 h-4 text-[#34D399]" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

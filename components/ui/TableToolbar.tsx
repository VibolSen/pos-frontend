"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FiArrowDown, FiArrowUp, FiFilter, FiSearch, FiX } from "react-icons/fi";
import { LuArrowUpDown } from "react-icons/lu";
import { usePreferences } from "@/components/PreferencesProvider";

export interface SortOption {
  key: string;
  label: string;
}

export function TableToolbar({
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  filterContent,
  activeFilterCount = 0,
  onClearFilters,
  sortOptions,
  sortKey = null,
  sortDir = "asc",
  onSortChange,
  className = "",
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filterContent?: ReactNode;
  activeFilterCount?: number;
  onClearFilters?: () => void;
  sortOptions?: SortOption[];
  sortKey?: string | null;
  sortDir?: "asc" | "desc";
  onSortChange?: (key: string | null, dir: "asc" | "desc") => void;
  className?: string;
}) {
  const { t } = usePreferences();
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement | null>(null);
  const sortRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterOpen && !sortOpen) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (filterOpen && filterRef.current && !filterRef.current.contains(target)) {
        setFilterOpen(false);
      }
      if (sortOpen && sortRef.current && !sortRef.current.contains(target)) {
        setSortOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setFilterOpen(false);
        setSortOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [filterOpen, sortOpen]);

  const activeSortOption = sortOptions?.find((o) => o.key === sortKey);

  return (
    <div className={`flex flex-nowrap items-center gap-2 ${className}`}>
      <div className="relative min-w-0 flex-1 sm:max-w-xs">
        <FiSearch className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t(searchPlaceholder)}
          className="w-full rounded-xl border border-zinc-200/90 bg-white py-2 pr-3 pl-9 text-sm text-zinc-900 shadow-2xs transition placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </div>

      {filterContent && (
        <div ref={filterRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setFilterOpen((o) => !o);
              setSortOpen(false);
            }}
            aria-expanded={filterOpen}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
              activeFilterCount > 0 || filterOpen
                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            }`}
          >
            <FiFilter className="h-4 w-4" />
            <span>{t("Filter")}</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-xs font-semibold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          {filterOpen && (
            <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xl ring-1 ring-zinc-950/5 sm:left-0 sm:right-auto dark:border-zinc-700 dark:bg-zinc-900 dark:ring-white/10">
              <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t("Filters")}
                </span>
                {activeFilterCount > 0 && onClearFilters && (
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    <FiX className="h-3 w-3" />
                    <span>{t("Clear all")}</span>
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-3">{filterContent}</div>
            </div>
          )}
        </div>
      )}

      {sortOptions && sortOptions.length > 0 && onSortChange && (
        <div ref={sortRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setSortOpen((o) => !o);
              setFilterOpen(false);
            }}
            aria-expanded={sortOpen}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
              sortKey || sortOpen
                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            }`}
          >
            {sortKey ? (
              sortDir === "asc" ? (
                <FiArrowUp className="h-4 w-4" />
              ) : (
                <FiArrowDown className="h-4 w-4" />
              )
            ) : (
              <LuArrowUpDown className="h-4 w-4" />
            )}
            <span>{activeSortOption ? t(activeSortOption.label) : t("Sort")}</span>
          </button>

          {sortOpen && (
            <div className="absolute right-0 z-30 mt-2 w-60 rounded-2xl border border-zinc-200/80 bg-white p-2 shadow-xl ring-1 ring-zinc-950/5 dark:border-zinc-700 dark:bg-zinc-900 dark:ring-white/10">
              <div className="mb-1 flex items-center justify-between border-b border-zinc-100 px-2 py-1.5 dark:border-zinc-800">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t("Sort by")}
                </span>
                {sortKey && (
                  <button
                    type="button"
                    onClick={() => {
                      onSortChange(null, "asc");
                      setSortOpen(false);
                    }}
                    className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    {t("Reset")}
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-0.5">
                {sortOptions.map((opt) => {
                  const isActive = sortKey === opt.key;
                  return (
                    <div
                      key={opt.key}
                      className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-sm ${
                        isActive
                          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                          : "text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!isActive) {
                            onSortChange(opt.key, "asc");
                          } else {
                            onSortChange(opt.key, sortDir === "asc" ? "desc" : "asc");
                          }
                        }}
                        className="flex-1 text-left font-medium"
                      >
                        {t(opt.label)}
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onSortChange(opt.key, "asc");
                            setSortOpen(false);
                          }}
                          aria-label={`Sort ${opt.label} ascending`}
                          title="Ascending"
                          className={`rounded-md p-1 transition ${
                            isActive && sortDir === "asc"
                              ? "bg-emerald-600 text-white"
                              : "text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                          }`}
                        >
                          <FiArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSortChange(opt.key, "desc");
                            setSortOpen(false);
                          }}
                          aria-label={`Sort ${opt.label} descending`}
                          title="Descending"
                          className={`rounded-md p-1 transition ${
                            isActive && sortDir === "desc"
                              ? "bg-emerald-600 text-white"
                              : "text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                          }`}
                        >
                          <FiArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

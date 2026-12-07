"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FiArrowDown, FiArrowUp, FiChevronLeft, FiChevronRight, FiX } from "react-icons/fi";
import { LuArrowUpDown } from "react-icons/lu";
import { usePreferences } from "@/components/PreferencesProvider";

export interface Column<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  sticky?: "left" | "right";
  stickyWidth?: number;
  className?: string;
  sortValue?: (row: T) => string | number | null | undefined;
  render: (row: T) => ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  emptyMessage = "No records found.",
  selectable = false,
  bulkActions,
  sortKey: controlledSortKey,
  sortDir: controlledSortDir,
  onSortChange,
  paginated = true,
  defaultPageSize = 10,
}: {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  emptyMessage?: string;
  selectable?: boolean;
  bulkActions?: (selectedRows: T[], clearSelection: () => void) => ReactNode;
  sortKey?: string | null;
  sortDir?: "asc" | "desc";
  onSortChange?: (key: string | null, dir: "asc" | "desc") => void;
  paginated?: boolean;
  defaultPageSize?: number;
}) {
  const { t } = usePreferences();
  const [internalSortKey, setInternalSortKey] = useState<string | null>(null);
  const [internalSortDir, setInternalSortDir] = useState<"asc" | "desc">("asc");
  const [selectedKeys, setSelectedKeys] = useState<Set<string | number>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const headerCheckboxRef = useRef<HTMLInputElement | null>(null);

  const sortKey = controlledSortKey !== undefined ? controlledSortKey : internalSortKey;
  const sortDir = controlledSortDir !== undefined ? controlledSortDir : internalSortDir;

  const enableSelection = selectable || Boolean(bulkActions);

  function handleSort(col: Column<T>) {
    if (!col.sortValue) return;
    let nextKey: string | null = col.key;
    let nextDir: "asc" | "desc" = "asc";
    if (sortKey !== col.key) {
      nextKey = col.key;
      nextDir = "asc";
    } else if (sortDir === "asc") {
      nextKey = col.key;
      nextDir = "desc";
    } else {
      nextKey = null;
      nextDir = "asc";
    }
    if (onSortChange) {
      onSortChange(nextKey, nextDir);
    } else {
      setInternalSortKey(nextKey);
      setInternalSortDir(nextDir);
    }
  }

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;

    const getVal = col.sortValue;
    return [...data].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;

      let cmp = 0;
      if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv), undefined, {
          numeric: true,
          sensitivity: "base",
        });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [data, columns, sortKey, sortDir]);

  const validKeys = useMemo(() => {
    const keys = new Set<string | number>();
    for (const row of sortedData) {
      keys.add(rowKey(row));
    }
    return keys;
  }, [sortedData, rowKey]);

  const activeSelectedKeys = useMemo(() => {
    const next = new Set<string | number>();
    for (const k of selectedKeys) {
      if (validKeys.has(k)) next.add(k);
    }
    return next;
  }, [selectedKeys, validKeys]);

  const selectedRows = useMemo(
    () => sortedData.filter((row) => activeSelectedKeys.has(rowKey(row))),
    [sortedData, activeSelectedKeys, rowKey]
  );

  const allSelected =
    sortedData.length > 0 && activeSelectedKeys.size === sortedData.length;
  const someSelected =
    activeSelectedKeys.size > 0 && activeSelectedKeys.size < sortedData.length;

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  function toggleAll() {
    if (allSelected) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(sortedData.map((r) => rowKey(r))));
    }
  }

  function toggleRow(key: string | number) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function clearSelection() {
    setSelectedKeys(new Set());
  }

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const visibleData = useMemo(() => {
    if (!paginated) return sortedData;
    const start = (safePage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [paginated, sortedData, safePage, pageSize]);

  const totalColumns = columns.length + (enableSelection ? 1 : 0);
  const hasStickyColumns = columns.some((c) => Boolean(c.sticky));
  const stickyLeftOffsets = useMemo(() => {
    const offsets: Record<string, number> = {};
    let currentLeft = enableSelection ? 48 : 0;
    for (const col of columns) {
      if (col.sticky === "left") {
        offsets[col.key] = currentLeft;
        currentLeft += col.stickyWidth ?? 160;
      }
    }
    return offsets;
  }, [columns, enableSelection]);
  const lastLeftStickyKey = useMemo(() => {
    let last: string | null = null;
    for (const col of columns) {
      if (col.sticky === "left") last = col.key;
    }
    return last;
  }, [columns]);

  return (
    <div className="flex flex-col gap-3">
      {enableSelection && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <div className="flex items-center gap-2 font-medium text-emerald-900 dark:text-emerald-200">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-600 px-2 text-xs font-semibold text-white">
              {selectedRows.length}
            </span>
            <span>{t("selected")}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions?.(selectedRows, clearSelection)}
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-white/70 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <FiX className="h-3.5 w-3.5" />
              <span>{t("Clear")}</span>
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white shadow-xs ring-1 ring-zinc-950/[0.03] dark:border-zinc-800/80 dark:bg-zinc-900 dark:ring-white/[0.04]">
        <table className={`w-full text-left text-sm ${hasStickyColumns ? "border-separate border-spacing-0" : ""}`}>
          <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:border-zinc-800/80 dark:bg-zinc-900/60 dark:text-zinc-400">
            <tr>
              {enableSelection && (
                <th
                  style={hasStickyColumns ? { left: 0, width: 48, minWidth: 48, maxWidth: 48 } : undefined}
                  className={`w-12 border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800/80 ${
                    hasStickyColumns
                      ? "sticky z-30 bg-zinc-50 dark:bg-zinc-900"
                      : ""
                  }`}
                >
                  <input
                    ref={headerCheckboxRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    disabled={sortedData.length === 0 || loading}
                    aria-label="Select all rows"
                    className="h-4 w-4 cursor-pointer rounded border-zinc-300 accent-emerald-600 dark:border-zinc-600"
                  />
                </th>
              )}
              {columns.map((col) => {
                const isSortable = Boolean(col.sortValue);
                const isActive = sortKey === col.key;
                const isLastLeft = col.key === lastLeftStickyKey;
                const stickyLeftClass =
                  col.sticky === "left"
                    ? `sticky z-20 bg-zinc-50 dark:bg-zinc-900 ${
                        isLastLeft
                          ? "border-r border-zinc-200/80 shadow-[4px_0_8px_-4px_rgba(0,0,0,0.08)] dark:border-zinc-800"
                          : ""
                      }`
                    : col.sticky === "right"
                    ? "sticky right-0 z-20 bg-zinc-50 border-l border-zinc-200/80 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.08)] dark:bg-zinc-900 dark:border-zinc-800"
                    : "";
                const stickyStyle =
                  col.sticky === "left"
                    ? {
                        left: stickyLeftOffsets[col.key] ?? 0,
                        ...(col.stickyWidth
                          ? { width: col.stickyWidth, minWidth: col.stickyWidth }
                          : {}),
                      }
                    : undefined;

                return (
                  <th
                    key={col.key}
                    style={stickyStyle}
                    className={`border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800/80 ${
                      hasStickyColumns ? "whitespace-nowrap" : ""
                    } ${col.align === "right" ? "text-right" : ""} ${stickyLeftClass} ${
                      col.className ?? ""
                    }`}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={`inline-flex items-center gap-1 font-semibold uppercase transition hover:text-zinc-900 dark:hover:text-zinc-100 ${col.align === "right" ? "flex-row-reverse" : ""
                          }`}
                      >
                        <span>{t(col.header)}</span>
                        {isActive ? (
                          sortDir === "asc" ? (
                            <FiArrowUp className="h-3.5 w-3.5" />
                          ) : (
                            <FiArrowDown className="h-3.5 w-3.5" />
                          )
                        ) : (
                          <LuArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      t(col.header)
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {loading ? (
              Array.from({ length: 5 }).map((_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`} className="animate-pulse">
                  {Array.from({ length: totalColumns }).map((__, colIdx) => (
                    <td key={colIdx} className="px-4 py-3.5">
                      <div className="h-4 w-full max-w-[140px] rounded-md bg-zinc-200/70 dark:bg-zinc-800" />
                    </td>
                  ))}
                </tr>
              ))
            ) : sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={totalColumns}
                  className="px-4 py-8 text-center text-zinc-500"
                >
                  {t(emptyMessage)}
                </td>
              </tr>
            ) : (
              visibleData.map((row) => {
                const key = rowKey(row);
                const isSelected = activeSelectedKeys.has(key);
                return (
                  <tr
                    key={key}
                    className={`group ${
                      isSelected
                        ? "bg-emerald-50/50 dark:bg-emerald-950/20"
                        : "hover:bg-zinc-50/60 dark:hover:bg-zinc-800/40"
                    }`}
                  >
                    {enableSelection && (
                      <td
                        style={hasStickyColumns ? { left: 0, width: 48, minWidth: 48, maxWidth: 48 } : undefined}
                        className={`w-12 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800 ${
                          hasStickyColumns
                            ? `sticky z-20 ${
                                isSelected
                                  ? "bg-emerald-50 dark:bg-emerald-950"
                                  : "bg-white group-hover:bg-zinc-50 dark:bg-zinc-900 dark:group-hover:bg-zinc-800"
                              }`
                            : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(key)}
                          aria-label={`Select row ${key}`}
                          className="h-4 w-4 cursor-pointer rounded border-zinc-300 accent-emerald-600 dark:border-zinc-600"
                        />
                      </td>
                    )}
                    {columns.map((col) => {
                      const stickyBg = isSelected
                        ? "bg-emerald-50 dark:bg-emerald-950"
                        : "bg-white group-hover:bg-zinc-50 dark:bg-zinc-900 dark:group-hover:bg-zinc-800";
                      const isLastLeft = col.key === lastLeftStickyKey;
                      const stickyCellClass =
                        col.sticky === "left"
                          ? `sticky z-10 ${stickyBg} ${
                              isLastLeft
                                ? "border-r border-zinc-200/80 shadow-[4px_0_8px_-4px_rgba(0,0,0,0.08)] dark:border-zinc-800"
                                : ""
                            }`
                          : col.sticky === "right"
                          ? `sticky right-0 z-10 ${stickyBg} border-l border-zinc-200/80 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.08)] dark:border-zinc-800`
                          : "";
                      const stickyStyle =
                        col.sticky === "left"
                          ? {
                              left: stickyLeftOffsets[col.key] ?? 0,
                              ...(col.stickyWidth
                                ? { width: col.stickyWidth, minWidth: col.stickyWidth }
                                : {}),
                            }
                          : undefined;

                      return (
                        <td
                          key={col.key}
                          style={stickyStyle}
                          className={`border-b border-zinc-200 px-4 py-3 dark:border-zinc-800 ${
                            hasStickyColumns ? "whitespace-nowrap" : ""
                          } ${col.align === "right" ? "text-right" : ""} ${stickyCellClass} ${
                            col.className ?? ""
                          }`}
                        >
                          {col.render(row)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {paginated && !loading && sortedData.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-zinc-500 dark:text-zinc-400">
          <div>
            {t("Showing")}{" "}
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {(safePage - 1) * pageSize + 1}
            </span>
            –
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {Math.min(safePage * pageSize, sortedData.length)}
            </span>{" "}
            {t("of")}{" "}
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {sortedData.length}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5">
              <span>{t("Rows:")}</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
                aria-label="Previous page"
                className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FiChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 font-medium text-zinc-700 dark:text-zinc-300">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}
                aria-label="Next page"
                className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FiChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { FiAward, FiTrendingUp } from "react-icons/fi";
import { StatusBadge } from "@/components/StatusBadge";
import { getStaffLeaderboard } from "@/lib/api";
import type { StaffLeader } from "@/lib/types";

export function StaffLeaderboardWidget({ outletId }: { outletId?: number }) {
  const [leaders, setLeaders] = useState<StaffLeader[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getStaffLeaderboard({ outlet_id: outletId })
      .then((res) => {
        if (active) setLeaders(res.data.leaders);
      })
      .catch(() => {
        // ignore if role lacks data
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [outletId]);

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <FiAward className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Staff Performance Leaderboard</h2>
            <p className="text-xs text-zinc-500">Monthly sales volume & achievement badges</p>
          </div>
        </div>
        <FiTrendingUp className="h-4 w-4 text-emerald-500" />
      </div>

      {loading ? (
        <p className="py-6 text-center text-xs text-zinc-500">Loading leaderboard...</p>
      ) : leaders.length === 0 ? (
        <p className="py-6 text-center text-xs text-zinc-500">
          Complete POS sales to unlock staff rankings and achievements.
        </p>
      ) : (
        <div className="space-y-2.5">
          {leaders.slice(0, 6).map((leader) => (
            <div
              key={leader.user_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50/50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/40"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    leader.rank === 1
                      ? "bg-amber-400 text-zinc-950"
                      : leader.rank === 2
                      ? "bg-zinc-300 text-zinc-900"
                      : leader.rank === 3
                      ? "bg-amber-700 text-white"
                      : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  #{leader.rank}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{leader.name}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500">
                      {leader.orders_count} orders · avg ${leader.avg_ticket.toFixed(2)}
                    </span>
                    {leader.badges.map((badge) => (
                      <StatusBadge key={badge} label={badge} tone="success" />
                    ))}
                  </div>
                </div>
              </div>
              <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                ${leader.total_sales.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

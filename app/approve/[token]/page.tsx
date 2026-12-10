"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FiCheckCircle, FiShield, FiXCircle } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { approveOverrideRequest, getOverrideRequestStatus } from "@/lib/api";
import type { OverrideRequest } from "@/lib/types";

export default function ApproveOverridePage() {
  const params = useParams<{ token: string }>();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [req, setReq] = useState<OverrideRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user || !params.token) return;
    getOverrideRequestStatus(params.token)
      .then((res) => setReq(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Override request not found."))
      .finally(() => setLoading(false));
  }, [authLoading, user, params.token]);

  async function handleDecision(decision: "approved" | "rejected") {
    if (!params.token) return;
    setSubmitting(true);
    try {
      const res = await approveOverrideRequest(params.token, decision);
      setReq(res.data);
      showToast(res.message, decision === "approved" ? "success" : "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to submit decision.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-950">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <FiShield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold">Remote Supervisor Override</h1>
            <p className="text-xs text-zinc-500">Approve or reject cashier authorization request</p>
          </div>
        </div>

        {authLoading || loading ? (
          <p className="py-8 text-center text-sm text-zinc-500">Loading override request...</p>
        ) : !user ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Please sign in with a Supervisor, Manager, or Admin account to approve this request.
            </p>
            <Link
              href="/login"
              className="inline-block rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Sign In
            </Link>
          </div>
        ) : error || !req ? (
          <p className="py-6 text-center text-sm text-red-600">{error ?? "Request not found."}</p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5 rounded-xl bg-zinc-50 p-4 text-sm dark:bg-zinc-950">
              <div className="flex justify-between">
                <span className="text-zinc-500">Action</span>
                <span className="font-mono font-semibold">{req.action}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Requested By</span>
                <span className="font-medium">{req.requested_by_name ?? `User #${req.requested_by}`}</span>
              </div>
              {req.reason && (
                <div className="flex justify-between">
                  <span className="text-zinc-500">Reason</span>
                  <span className="font-medium">{req.reason}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-zinc-500">Status</span>
                <span className="font-semibold uppercase text-emerald-600 dark:text-emerald-400">
                  {req.status}
                </span>
              </div>
            </div>

            {req.status === "pending" ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDecision("rejected")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400"
                >
                  <FiXCircle className="h-4 w-4" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDecision("approved")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <FiCheckCircle className="h-4 w-4" />
                  <span>Approve</span>
                </button>
              </div>
            ) : (
              <p className="text-center text-xs text-zinc-500">
                This request has been <strong>{req.status}</strong>
                {req.approved_by_name ? ` by ${req.approved_by_name}` : ""}. You can close this tab.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

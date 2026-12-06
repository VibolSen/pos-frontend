"use client";

import { useEffect, useRef, useState } from "react";
import { FiCheckCircle, FiEdit3, FiShoppingBag } from "react-icons/fi";
import { formatKhr, useSettings } from "@/components/SettingsProvider";

interface DisplayCartItem {
  name: string;
  qty: number;
  price: number;
}

interface CustomerDisplayState {
  items: DisplayCartItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  tenderType?: string;
  lastReceipt?: string | null;
}

export default function CustomerDisplayPage() {
  const { settings } = useSettings();
  const [state, setState] = useState<CustomerDisplayState>({
    items: [],
    subtotal: 0,
    discount: 0,
    tax: 0,
    grandTotal: 0,
  });
  const [signed, setSigned] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("pos_customer_display");
    channel.onmessage = (event) => {
      if (event.data && typeof event.data === "object") {
        setState(event.data as CustomerDisplayState);
        setSigned(false);
      }
    };
    return () => channel.close();
  }, []);

  function startDraw(x: number, y: number) {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function moveDraw(x: number, y: number) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#10b981";
    ctx.lineTo(x, y);
    ctx.stroke();
    setSigned(true);
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setSigned(false);
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-zinc-950 text-zinc-50 lg:grid-cols-12">
      {/* Left: Store Branding & Promotional Media */}
      <section className="flex flex-col justify-between bg-gradient-to-br from-emerald-950 via-zinc-950 to-zinc-900 p-8 lg:col-span-5">
        <div>
          <div className="flex items-center gap-3">
            {settings.store_logo_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={settings.store_logo_url}
                alt={settings.store_name}
                className="h-12 w-12 rounded-2xl bg-white p-1 object-contain"
              />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-lg font-extrabold">
                {(settings.store_name || "P").slice(0, 1).toUpperCase()}
              </span>
            )}
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {settings.store_name || "POS Store"}
              </h1>
              <p className="text-xs text-emerald-300/80">
                Customer-Facing Display
              </p>
            </div>
          </div>

          <div className="mt-10 rounded-3xl border border-emerald-500/20 bg-emerald-950/40 p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Welcome
            </p>
            <p className="mt-2 text-2xl font-bold leading-snug">
              {settings.receipt_header || "Thank you for shopping with us!"}
            </p>
            {settings.store_address && (
              <p className="mt-3 text-sm text-zinc-400">
                {settings.store_address}
              </p>
            )}
          </div>

          {(state.tenderType === "khqr" || state.tenderType === "aba_payway") &&
            settings.khqr_qr_image_url && (
              <div className="mt-6 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={settings.khqr_qr_image_url}
                  alt="Scan KHQR"
                  className="h-28 w-28 rounded-xl bg-white p-1.5 object-contain"
                />
                <div>
                  <p className="text-sm font-bold text-emerald-300">
                    Scan to Pay ({state.tenderType.toUpperCase()})
                  </p>
                  <p className="text-xs text-zinc-300">
                    {settings.khqr_merchant_name || settings.store_name}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold">
                    ${state.grandTotal.toFixed(2)}
                  </p>
                </div>
              </div>
            )}
        </div>

        <p className="mt-8 text-xs text-zinc-500">
          {settings.receipt_footer || "Please come again!"}
        </p>
      </section>

      {/* Right: Live Order Breakdown & E-Signature */}
      <section className="flex flex-col justify-between p-8 lg:col-span-7">
        <div>
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <FiShoppingBag className="h-5 w-5 text-emerald-400" />
              <span>Your Order</span>
            </h2>
            {state.lastReceipt && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
                <FiCheckCircle className="h-3.5 w-3.5" />
                <span>Paid · {state.lastReceipt}</span>
              </span>
            )}
          </div>

          {state.items.length === 0 ? (
            <div className="py-16 text-center text-zinc-500">
              Ready for next customer...
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-zinc-800">
              {state.items.map((item, idx) => (
                <li
                  key={`${item.name}-${idx}`}
                  className="flex items-center justify-between py-3 text-base"
                >
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-xs text-zinc-400">
                      {item.qty} × ${item.price.toFixed(2)}
                    </p>
                  </div>
                  <span className="font-mono font-bold">
                    ${(item.qty * item.price).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-5 border-t border-zinc-800 pt-6">
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-zinc-400">
              <span>Subtotal</span>
              <span className="font-mono">${state.subtotal.toFixed(2)}</span>
            </div>
            {state.discount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Discount</span>
                <span className="font-mono">-${state.discount.toFixed(2)}</span>
              </div>
            )}
            {state.tax > 0 && (
              <div className="flex justify-between text-zinc-400">
                <span>{settings.tax_label || "Tax"}</span>
                <span className="font-mono">${state.tax.toFixed(2)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-2 text-3xl font-extrabold">
              <span>Total</span>
              <div className="text-right font-mono">
                <p className="text-emerald-400">${state.grandTotal.toFixed(2)}</p>
                <p className="text-sm font-semibold text-zinc-400">
                  {formatKhr(state.grandTotal, settings)}
                </p>
              </div>
            </div>
          </div>

          {/* Customer E-Signature Pad */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <FiEdit3 className="h-3.5 w-3.5" />
                <span>Customer E-Signature {signed ? "(Signed)" : ""}</span>
              </span>
              <button
                type="button"
                onClick={clearSignature}
                className="text-emerald-400 hover:underline"
              >
                Clear
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={520}
              height={96}
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                startDraw(e.clientX - rect.left, e.clientY - rect.top);
              }}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                moveDraw(e.clientX - rect.left, e.clientY - rect.top);
              }}
              onPointerUp={() => {
                drawingRef.current = false;
              }}
              onPointerLeave={() => {
                drawingRef.current = false;
              }}
              className="w-full cursor-crosshair rounded-xl border border-dashed border-zinc-700 bg-zinc-950"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

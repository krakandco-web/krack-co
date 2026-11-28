"use client";

import Script from "next/script";
import { useState, type FormEvent } from "react";
import { money } from "../lib/catalogue";

type Line = { variant_id: string; quantity: number };
type Quote = { subtotal: number; shipping: number; total: number };
type Proof = { key: string; token: string };
type PaymentResult = {
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type Order = {
  id: string;
  status: string;
  gateway?: string;
  publicKey?: string;
  total?: number;
};
type Gateway = new (options: {
  key: string;
  order_id: string;
  amount: number;
  currency: "INR";
  name: string;
  handler: (result: PaymentResult) => void;
  modal: { ondismiss: () => void };
}) => { open: () => void };
const proofKey = "krak-checkout-attempt";

function previousAttempt(): { proof: Proof; lines: Line[] } | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(proofKey) || "null");
    return value?.proof && Array.isArray(value.lines) ? value : null;
  } catch {
    return null;
  }
}

async function checkout<T>(input: unknown): Promise<T> {
  const response = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error ?? "Checkout could not be completed.");
  return data as T;
}

export function CheckoutForm({
  lines,
  onlinePayments,
  onOrderConfirmed,
}: {
  lines: Line[];
  onlinePayments: boolean;
  onOrderConfirmed: (lines: Line[]) => void;
}) {
  const [method, setMethod] = useState<"cod" | "razorpay">(
    onlinePayments ? "razorpay" : "cod",
  );
  const [quote, setQuote] = useState<Quote | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function updateOrder(result: Order, submitted: Line[]) {
    setOrder(result);
    if (result.status === "confirmed" || result.status === "fulfilled") {
      onOrderConfirmed(submitted);
      sessionStorage.removeItem(proofKey);
      setMessage("Your order is confirmed.");
    } else if (result.status === "cancelled") {
      sessionStorage.removeItem(proofKey);
      setMessage("This order was cancelled. Review a new quote to try again.");
      setQuote(null);
    } else {
      setMessage("Payment is pending. You can check the order status here.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lines.length || busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const { email, ...address } = values;
    setBusy(true);
    setMessage("");
    try {
      if (!quote) {
        setQuote(
          await checkout<Quote>({
            action: "quote",
            lines,
            pin: address.pin,
            method,
          }),
        );
        setBusy(false);
        return;
      }
      const attempt = previousAttempt() ?? {
        proof: { key: crypto.randomUUID(), token: crypto.randomUUID() },
        lines,
      };
      sessionStorage.setItem(proofKey, JSON.stringify(attempt));
      const result = await checkout<Order>({
        action: "place",
        ...attempt.proof,
        lines,
        address,
        email,
        method,
        expectedTotal: quote.total,
      });
      updateOrder(result, attempt.lines);
      if (!result.gateway || result.status !== "awaiting_payment") {
        setBusy(false);
        return;
      }
      const Razorpay = (window as Window & { Razorpay?: Gateway }).Razorpay;
      if (!Razorpay) {
        setMessage("The payment window could not load. Try opening it again.");
        setBusy(false);
        return;
      }
      new Razorpay({
        key: result.publicKey!,
        order_id: result.gateway,
        amount: result.total!,
        currency: "INR",
        name: "KRAK&CO.",
        handler: async (payment) => {
          try {
            const verified = await checkout<Order>({
              action: "verify",
              ...attempt.proof,
              paymentId: payment.razorpay_payment_id,
              signature: payment.razorpay_signature,
            });
            updateOrder(verified, attempt.lines);
          } catch (error) {
            setMessage(
              error instanceof Error
                ? error.message
                : "Could not verify payment.",
            );
          } finally {
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      }).open();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Checkout could not be completed.",
      );
      setQuote(null);
      setBusy(false);
    }
  }

  async function checkStatus() {
    const attempt = previousAttempt();
    if (!attempt) {
      setMessage("There is no pending order for this browser tab.");
      return;
    }
    setBusy(true);
    try {
      updateOrder(
        await checkout<Order>({ action: "status", ...attempt.proof }),
        attempt.lines,
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not check order status.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-card checkout-form">
      {onlinePayments && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="afterInteractive"
        />
      )}
      {order && (
        <p>
          <strong>Order reference</strong> {order.id}
        </p>
      )}
      {lines.length > 0 &&
        order?.status !== "confirmed" &&
        order?.status !== "fulfilled" && (
          <form onSubmit={submit} onChange={() => setQuote(null)}>
            <div className="account-fields">
              <label>
                Full name
                <input
                  name="fullName"
                  autoComplete="name"
                  maxLength={160}
                  required
                />
              </label>
              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                />
              </label>
              <label>
                Phone number
                <input name="phone" type="tel" autoComplete="tel" required />
              </label>
              <label>
                House number and street
                <input
                  name="line1"
                  autoComplete="address-line1"
                  maxLength={160}
                  required
                />
              </label>
              <label>
                Landmark or apartment
                <input
                  name="line2"
                  autoComplete="address-line2"
                  maxLength={160}
                />
              </label>
              <label>
                City
                <input
                  name="city"
                  autoComplete="address-level2"
                  maxLength={100}
                  required
                />
              </label>
              <label>
                State or union territory
                <input
                  name="state"
                  autoComplete="address-level1"
                  maxLength={100}
                  required
                />
              </label>
              <label>
                PIN code
                <input
                  name="pin"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  pattern="[1-9][0-9]{5}"
                  maxLength={6}
                  required
                />
              </label>
              <label>
                Payment method
                <select
                  value={method}
                  onChange={(event) =>
                    setMethod(
                      event.target.value === "razorpay" ? "razorpay" : "cod",
                    )
                  }
                >
                  {onlinePayments && (
                    <option value="razorpay">Pay online</option>
                  )}
                  <option value="cod">Cash on delivery</option>
                </select>
              </label>
            </div>
            {quote && (
              <p className="checkout-total">
                Items {money(quote.subtotal)} · Delivery {money(quote.shipping)}{" "}
                · <strong>Total {money(quote.total)}</strong>
              </p>
            )}
            <button className="button primary" type="submit" disabled={busy}>
              {quote
                ? method === "cod"
                  ? "Place Order"
                  : "Open Payment"
                : "Review Total"}
            </button>
          </form>
        )}
      {order?.status !== "confirmed" && order?.status !== "fulfilled" && (
        <button
          className="button secondary"
          type="button"
          disabled={busy}
          onClick={checkStatus}
        >
          Check Last Order
        </button>
      )}
      <p className="account-status" role="status">
        {message}
      </p>
    </div>
  );
}

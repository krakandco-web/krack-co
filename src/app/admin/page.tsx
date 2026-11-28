"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money } from "../../lib/catalogue";

type Fulfillment = {
  supplier_id: string;
  status: string;
  carrier: string | null;
  tracking_number: string | null;
  suppliers: { name: string } | null;
};
type Operations = {
  orders: {
    id: string;
    status: string;
    total_paise: number;
    payment_method: string;
    order_fulfillments: Fulfillment[];
    payments: { status: string } | null;
    email: string;
    address: Record<string, string>;
  }[];
  inventory: {
    variant_id: string;
    on_hand: number;
    reserved: number;
    product_variants: {
      sku: string;
      pack_size: string;
      products: { name: string } | null;
    } | null;
  }[];
};
const nextStatus: Record<string, string | undefined> = {
  pending: "processing",
  processing: "shipped",
  shipped: "delivered",
};

async function operationsRequest<T>(body?: unknown): Promise<T> {
  const response = await fetch(
    "/api/admin",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "The operation failed.");
  return data as T;
}

export default function AdminPage() {
  const [data, setData] = useState<Operations>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    operationsRequest<Operations>()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error: Error) => {
        if (active) setMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(body: unknown) {
    setBusy(true);
    setMessage("");
    try {
      await operationsRequest(body);
      setData(await operationsRequest<Operations>());
      setMessage("Update saved.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "The operation failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="section shell account-page">
      <Link href="/account">Account</Link>
      <h1>Store Operations</h1>
      <p role="status">{message || (!data ? "Loading operations…" : "")}</p>
      {data && (
        <>
          <section className="account-card">
            <h2>Inventory</h2>
            {data.inventory.length ? (
              <ul className="cart-items">
                {data.inventory.map((item) => (
                  <li key={item.variant_id}>
                    <div>
                      <strong>
                        {item.product_variants?.products?.name ??
                          item.variant_id}
                      </strong>
                      <small>
                        {item.product_variants?.sku} · {item.reserved} reserved
                      </small>
                    </div>
                    <form
                      className="actions"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void save({
                          action: "inventory",
                          variantId: item.variant_id,
                          onHand: Number(
                            new FormData(event.currentTarget).get("stock"),
                          ),
                        });
                      }}
                    >
                      <label>
                        On hand
                        <input
                          name="stock"
                          type="number"
                          min={item.reserved}
                          max={1000000}
                          key={item.on_hand}
                          defaultValue={item.on_hand}
                          required
                        />
                      </label>
                      <button className="button secondary" disabled={busy}>
                        Save Stock
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No inventory has been added.</p>
            )}
          </section>
          <section className="account-card checkout-form">
            <h2>Recent orders</h2>
            {data.orders.length ? (
              data.orders.map((order) => (
                <details key={order.id}>
                  <summary>
                    {order.id} · {order.status.replaceAll("_", " ")} ·{" "}
                    {money(order.total_paise)}
                  </summary>
                  {["confirmed", "fulfilled"].includes(order.status) && (
                    <p>
                      {order.address.fullName} · {order.address.phone} ·{" "}
                      {order.email}
                      <br />
                      {[
                        order.address.line1,
                        order.address.line2,
                        order.address.city,
                        order.address.state,
                        order.address.pin,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                  {order.order_fulfillments.map((shipment) => {
                    const next =
                      order.status === "confirmed"
                        ? nextStatus[shipment.status]
                        : undefined;
                    return (
                      <div
                        key={shipment.supplier_id}
                        className="account-status"
                      >
                        <p>
                          <strong>
                            {shipment.suppliers?.name ?? shipment.supplier_id}
                          </strong>{" "}
                          · {shipment.status}
                          {shipment.tracking_number
                            ? ` · ${shipment.carrier ?? ""} ${shipment.tracking_number}`
                            : ""}
                        </p>
                        {next && (
                          <form
                            className="actions"
                            onSubmit={(event) => {
                              event.preventDefault();
                              const fields = Object.fromEntries(
                                new FormData(event.currentTarget),
                              );
                              void save({
                                action: "fulfillment",
                                orderId: order.id,
                                supplierId: shipment.supplier_id,
                                status: next,
                                ...fields,
                              });
                            }}
                          >
                            {next === "shipped" && (
                              <>
                                <label>
                                  Carrier
                                  <input
                                    name="carrier"
                                    maxLength={100}
                                    required
                                  />
                                </label>
                                <label>
                                  Tracking number
                                  <input
                                    name="tracking"
                                    maxLength={160}
                                    required
                                  />
                                </label>
                              </>
                            )}
                            <button
                              className="button secondary"
                              disabled={busy}
                            >
                              Mark {next}
                            </button>
                          </form>
                        )}
                      </div>
                    );
                  })}
                  {order.payments?.status === "cod_due" && (
                    <button
                      className="button secondary"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void save({ action: "cod", orderId: order.id })
                      }
                    >
                      Record COD Payment
                    </button>
                  )}
                </details>
              ))
            ) : (
              <p>No orders yet.</p>
            )}
          </section>
        </>
      )}
    </main>
  );
}

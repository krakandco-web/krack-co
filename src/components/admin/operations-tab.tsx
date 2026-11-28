"use client";

import { useState } from "react";
import { money } from "../../lib/catalogue";
import type { AdminData } from "./types";

const nextStatus: Record<string, string | undefined> = {
  pending: "processing",
  processing: "shipped",
  shipped: "delivered",
};

export function OperationsTab({
  data,
  busy,
  onSave,
}: {
  data: AdminData;
  busy: boolean;
  onSave: (body: unknown, successMessage?: string) => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const orders = data.orders.filter(
    (o) => statusFilter === "all" || o.status === statusFilter,
  );

  return (
    <div className="admin-stack">
      <section className="account-card">
        <h2>Inventory Quick-Stock</h2>
        {data.inventory.length ? (
          <ul className="cart-items">
            {data.inventory.map((item) => (
              <li key={item.variant_id}>
                <div>
                  <strong>
                    {item.product_variants?.products?.name ?? item.variant_id}
                  </strong>
                  <small>
                    {item.product_variants?.sku} ·{" "}
                    {item.product_variants?.pack_size} · {item.reserved}{" "}
                    reserved
                  </small>
                </div>
                <form
                  className="actions"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void onSave(
                      {
                        action: "inventory",
                        variantId: item.variant_id,
                        onHand: Number(
                          new FormData(event.currentTarget).get("stock"),
                        ),
                      },
                      "Stock updated.",
                    );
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
        <div className="admin-section-header">
          <h2>Orders &amp; Fulfilment ({orders.length})</h2>
          <select
            aria-label="Filter orders by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="awaiting_payment">Awaiting payment</option>
            <option value="confirmed">Confirmed</option>
            <option value="fulfilled">Fulfilled</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {orders.length ? (
          orders.map((order) => (
            <details key={order.id} className="admin-product-card">
              <summary>
                <span>
                  <strong>{order.id.slice(0, 8)}…</strong> ·{" "}
                  {order.status.replaceAll("_", " ")} ·{" "}
                  {money(order.total_paise)} ·{" "}
                  <small>{order.payment_method.toUpperCase()}</small>
                </span>
              </summary>
              <div className="admin-product-body">
                {["confirmed", "fulfilled"].includes(order.status) && (
                  <p>
                    <strong>Customer:</strong> {order.address.fullName} ·{" "}
                    {order.address.phone} · {order.email}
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

                {order.order_items && order.order_items.length > 0 && (
                  <ul className="cart-items">
                    {order.order_items.map((item) => (
                      <li key={item.variant_id}>
                        <div>
                          <strong>{item.product_name}</strong>
                          <small>
                            {item.pack_size} · SKU: {item.sku}
                          </small>
                        </div>
                        <span>
                          × {item.quantity} ·{" "}
                          {money(item.unit_price_paise * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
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
                            void onSave(
                              {
                                action: "fulfillment",
                                orderId: order.id,
                                supplierId: shipment.supplier_id,
                                status: next,
                                ...fields,
                              },
                              `Shipment marked ${next}.`,
                            );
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
                          <button className="button secondary" disabled={busy}>
                            Mark {next}
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}

                <div className="actions">
                  {order.payments?.status === "cod_due" && (
                    <button
                      className="button secondary"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void onSave(
                          { action: "cod", orderId: order.id },
                          "COD payment recorded.",
                        )
                      }
                    >
                      Record COD Payment
                    </button>
                  )}
                  {order.status === "awaiting_payment" && (
                    <button
                      className="button secondary"
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Cancel this unpaid order and release reserved stock?")) {
                          void onSave(
                            { action: "cancel_order", orderId: order.id },
                            "Unpaid order cancelled.",
                          );
                        }
                      }}
                    >
                      Cancel Unpaid Order
                    </button>
                  )}
                </div>
              </div>
            </details>
          ))
        ) : (
          <p className="admin-muted">
            {data.previewMode
              ? "Orders appear here when Supabase checkout is connected."
              : "No orders match this filter."}
          </p>
        )}
      </section>
    </div>
  );
}

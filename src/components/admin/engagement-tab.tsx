"use client";

import { useState } from "react";
import { money } from "../../lib/catalogue";
import type { AdminData } from "./types";

export function EngagementTab({
  data,
  busy,
  onSave,
}: {
  data: AdminData;
  busy: boolean;
  onSave: (body: unknown, successMessage?: string) => Promise<void>;
}) {
  const [pinPrefix, setPinPrefix] = useState("");
  const [feeRupees, setFeeRupees] = useState("49");
  const [codEnabled, setCodEnabled] = useState(true);

  return (
    <div className="admin-stack">
      <section className="account-card admin-stack">
        <h2>Shipping Rates &amp; PIN Coverage ({data.shippingRates.length})</h2>
        <ul className="cart-items">
          {data.shippingRates.map((rate) => (
            <li key={rate.pin_prefix}>
              <div>
                <strong>PIN {rate.pin_prefix}*</strong>
                <small>
                  {money(rate.fee_paise)} ·{" "}
                  {rate.cod_enabled ? "COD Allowed" : "Prepaid Only"} ·{" "}
                  {rate.active ? "Active" : "Disabled"}
                </small>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave({
                      action: "upsert_shipping_rate",
                      pinPrefix: rate.pin_prefix,
                      feePaise: rate.fee_paise,
                      codEnabled: !rate.cod_enabled,
                      active: rate.active,
                    })
                  }
                >
                  {rate.cod_enabled ? "Disable COD" : "Enable COD"}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave({
                      action: "upsert_shipping_rate",
                      pinPrefix: rate.pin_prefix,
                      feePaise: rate.fee_paise,
                      codEnabled: rate.cod_enabled,
                      active: !rate.active,
                    })
                  }
                >
                  {rate.active ? "Disable" : "Activate"}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave({
                      action: "delete_shipping_rate",
                      pinPrefix: rate.pin_prefix,
                    })
                  }
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>

        <form
          className="actions admin-subform"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave(
              {
                action: "upsert_shipping_rate",
                pinPrefix,
                feePaise: Math.round(Number(feeRupees) * 100),
                codEnabled,
                active: true,
              },
              `Shipping rate for PIN ${pinPrefix}* saved.`,
            );
            setPinPrefix("");
          }}
        >
          <label>
            PIN Prefix (1–6 digits)
            <input
              required
              pattern="^[0-9]{1,6}$"
              value={pinPrefix}
              onChange={(e) => setPinPrefix(e.target.value)}
              placeholder="600"
            />
          </label>
          <label>
            Delivery Fee (₹)
            <input
              required
              type="number"
              min={0}
              step="1"
              value={feeRupees}
              onChange={(e) => setFeeRupees(e.target.value)}
            />
          </label>
          <label className="admin-checkbox">
            <input
              type="checkbox"
              checked={codEnabled}
              onChange={(e) => setCodEnabled(e.target.checked)}
            />
            COD Enabled
          </label>
          <button className="button primary" disabled={busy}>
            Save Shipping Rule
          </button>
        </form>
      </section>

      <section className="account-card">
        <h2>
          Newsletter Subscribers ({data.newsletterSubscribers.length})
        </h2>
        {data.newsletterSubscribers.length ? (
          <ul className="cart-items">
            {data.newsletterSubscribers.map((sub) => (
              <li key={sub.email}>
                <strong>{sub.email}</strong>
                <small>{new Date(sub.consent_at).toLocaleString("en-IN")}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="admin-muted">No newsletter subscribers yet.</p>
        )}
      </section>

      <section className="account-card">
        <h2>Contact Messages ({data.contactMessages.length})</h2>
        {data.contactMessages.length ? (
          <ul className="cart-items">
            {data.contactMessages.map((msg) => (
              <li key={msg.id}>
                <div>
                  <strong>{msg.subject}</strong>
                  <small>
                    {msg.email} · {new Date(msg.created_at).toLocaleString("en-IN")}
                  </small>
                  <p>{msg.message}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="admin-muted">No contact messages yet.</p>
        )}
      </section>

      <section className="account-card">
        <h2>Recent Audit Log ({data.auditLogs.length})</h2>
        {data.auditLogs.length ? (
          <ul className="cart-items">
            {data.auditLogs.map((log) => (
              <li key={log.id}>
                <div>
                  <strong>{log.operation}</strong>
                  <small>
                    Entity: {log.entity_id} ·{" "}
                    {new Date(log.created_at).toLocaleString("en-IN")}
                  </small>
                </div>
                <code>{JSON.stringify(log.detail)}</code>
              </li>
            ))}
          </ul>
        ) : (
          <p className="admin-muted">No recent audit events.</p>
        )}
      </section>
    </div>
  );
}

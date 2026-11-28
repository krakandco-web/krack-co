"use client";

import { useState } from "react";
import { slugify, type AdminData } from "./types";

export function TaxonomyTab({
  data,
  busy,
  onSave,
}: {
  data: AdminData;
  busy: boolean;
  onSave: (body: unknown, successMessage?: string) => Promise<void>;
}) {
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");

  const [colName, setColName] = useState("");
  const [colSlug, setColSlug] = useState("");
  const [colDesc, setColDesc] = useState("");

  const [supName, setSupName] = useState("");
  const [supContact, setSupContact] = useState("");
  const [supEmail, setSupEmail] = useState("");
  const [supPhone, setSupPhone] = useState("");

  return (
    <div className="admin-stack">
      <section className="account-card admin-stack">
        <h2>Categories ({data.categories.length})</h2>
        <ul className="cart-items">
          {data.categories.map((cat) => (
            <li key={cat.id}>
              <div>
                <strong>{cat.name}</strong>
                <small>
                  /{cat.slug} · Order {cat.display_order} ·{" "}
                  {cat.active ? "Active" : "Hidden"}
                </small>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave(
                      {
                        action: "upsert_category",
                        id: cat.id,
                        slug: cat.slug,
                        name: cat.name,
                        description: cat.description,
                        displayOrder: cat.display_order,
                        active: !cat.active,
                      },
                      `Category "${cat.name}" ${cat.active ? "hidden" : "activated"}.`,
                    )
                  }
                >
                  {cat.active ? "Hide" : "Activate"}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave(
                      { action: "delete_category", id: cat.id },
                      "Category deleted.",
                    )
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
                action: "upsert_category",
                name: catName,
                slug: catSlug || slugify(catName),
                description: catDesc,
                displayOrder: data.categories.length,
                active: true,
              },
              `Category "${catName}" created.`,
            );
            setCatName("");
            setCatSlug("");
            setCatDesc("");
          }}
        >
          <label>
            Name
            <input
              required
              value={catName}
              onChange={(e) => {
                setCatName(e.target.value);
                if (!catSlug) setCatSlug(slugify(e.target.value));
              }}
              placeholder="Festive Packs"
            />
          </label>
          <label>
            Slug
            <input
              required
              value={catSlug}
              onChange={(e) => setCatSlug(slugify(e.target.value))}
              placeholder="festive-packs"
            />
          </label>
          <label>
            Description
            <input
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
            />
          </label>
          <button className="button primary" disabled={busy}>
            + Add Category
          </button>
        </form>
      </section>

      <section className="account-card admin-stack">
        <h2>Collections ({data.collections.length})</h2>
        {data.collections.length > 0 && (
          <ul className="cart-items">
            {data.collections.map((col) => (
              <li key={col.id}>
                <div>
                  <strong>{col.name}</strong>
                  <small>
                    /{col.slug} · {col.active ? "Active" : "Hidden"}
                  </small>
                </div>
                <div className="actions">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={() =>
                      void onSave({
                        action: "upsert_collection",
                        id: col.id,
                        slug: col.slug,
                        name: col.name,
                        description: col.description,
                        active: !col.active,
                      })
                    }
                  >
                    {col.active ? "Hide" : "Activate"}
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={() =>
                      void onSave({ action: "delete_collection", id: col.id })
                    }
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <form
          className="actions admin-subform"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave(
              {
                action: "upsert_collection",
                name: colName,
                slug: colSlug || slugify(colName),
                description: colDesc,
                active: true,
              },
              `Collection "${colName}" created.`,
            );
            setColName("");
            setColSlug("");
            setColDesc("");
          }}
        >
          <label>
            Name
            <input
              required
              value={colName}
              onChange={(e) => {
                setColName(e.target.value);
                if (!colSlug) setColSlug(slugify(e.target.value));
              }}
              placeholder="Diwali Specials"
            />
          </label>
          <label>
            Slug
            <input
              required
              value={colSlug}
              onChange={(e) => setColSlug(slugify(e.target.value))}
            />
          </label>
          <label>
            Description
            <input
              value={colDesc}
              onChange={(e) => setColDesc(e.target.value)}
            />
          </label>
          <button className="button primary" disabled={busy}>
            + Add Collection
          </button>
        </form>
      </section>

      <section className="account-card admin-stack">
        <h2>Suppliers ({data.suppliers.length})</h2>
        <ul className="cart-items">
          {data.suppliers.map((sup) => (
            <li key={sup.id}>
              <div>
                <strong>{sup.name}</strong>
                <small>
                  {[sup.contact_name, sup.email, sup.phone]
                    .filter(Boolean)
                    .join(" · ") || "No contact details"}
                </small>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave({
                      action: "upsert_supplier",
                      id: sup.id,
                      name: sup.name,
                      contactName: sup.contact_name,
                      email: sup.email,
                      phone: sup.phone,
                      active: !sup.active,
                    })
                  }
                >
                  {sup.active ? "Disable" : "Enable"}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave({ action: "delete_supplier", id: sup.id })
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
                action: "upsert_supplier",
                name: supName,
                contactName: supContact || null,
                email: supEmail || null,
                phone: supPhone || null,
                active: true,
              },
              `Supplier "${supName}" added.`,
            );
            setSupName("");
            setSupContact("");
            setSupEmail("");
            setSupPhone("");
          }}
        >
          <label>
            Supplier Name
            <input
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
            />
          </label>
          <label>
            Contact Person
            <input
              value={supContact}
              onChange={(e) => setSupContact(e.target.value)}
            />
          </label>
          <label>
            Email
            <input
              type="email"
              value={supEmail}
              onChange={(e) => setSupEmail(e.target.value)}
            />
          </label>
          <label>
            Phone
            <input
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
            />
          </label>
          <button className="button primary" disabled={busy}>
            + Add Supplier
          </button>
        </form>
      </section>
    </div>
  );
}

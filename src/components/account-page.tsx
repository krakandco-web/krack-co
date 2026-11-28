"use client";

import Link from "next/link";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { money } from "../lib/catalogue";

const storageKey = "krak-preview-profile";
const profileChanged = "krak-profile-changed";
const emptyProfile = "{}";

const fields = [
  {
    name: "fullName",
    label: "Full name",
    autoComplete: "name",
    required: true,
  },
  {
    name: "email",
    label: "Email address",
    autoComplete: "email",
    type: "email",
    required: true,
  },
  { name: "phone", label: "Phone number", autoComplete: "tel", type: "tel" },
  {
    name: "line1",
    label: "House number and street",
    autoComplete: "address-line1",
    required: true,
  },
  {
    name: "line2",
    label: "Landmark or apartment (optional)",
    autoComplete: "address-line2",
  },
  {
    name: "city",
    label: "City",
    autoComplete: "address-level2",
    required: true,
  },
  {
    name: "state",
    label: "State or union territory",
    autoComplete: "address-level1",
    required: true,
  },
  {
    name: "pin",
    label: "PIN code",
    autoComplete: "postal-code",
    pattern: "[0-9]{6}",
    inputMode: "numeric",
    required: true,
  },
] as const;

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(profileChanged, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(profileChanged, notify);
  };
}

function snapshot() {
  try {
    return localStorage.getItem(storageKey) ?? emptyProfile;
  } catch {
    return emptyProfile;
  }
}

function savedValue(profile: unknown, key: string) {
  if (profile && typeof profile === "object" && key in profile) {
    const value = (profile as Record<string, unknown>)[key];
    if (typeof value === "string") return value;
  }
  return "";
}

function profileFrom(snapshot: string): unknown {
  try {
    return JSON.parse(snapshot);
  } catch {
    return null;
  }
}

export function AccountPage({ live = false }: { live?: boolean }) {
  return live ? <LiveAccount /> : <PreviewAccount />;
}

type AccountData = {
  user: { email: string } | null;
  isAdmin?: boolean;
  address?: Record<string, string> | null;
  orders?: {
    id: string;
    status: string;
    created_at: string;
    total_paise: number;
    order_fulfillments: {
      status: string;
      carrier: string | null;
      tracking_number: string | null;
    }[];
  }[];
};

async function accountRequest<T>(body?: unknown): Promise<T> {
  const response = await fetch(
    "/api/account",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error ?? "Could not update your account.");
  return data as T;
}

function LiveAccount() {
  const [account, setAccount] = useState<AccountData>();
  const [mode, setMode] = useState<"sign-in" | "register" | "recover">(
    "sign-in",
  );
  const [recovery, setRecovery] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    accountRequest<AccountData>()
      .then((data) => {
        if (current) {
          setAccount(data);
          const params = new URLSearchParams(location.search);
          setRecovery(params.get("recovery") === "1");
          if (params.get("confirmation") === "failed")
            setMessage("This account link is invalid or has expired.");
        }
      })
      .catch((error: Error) => {
        if (current) setMessage(error.message);
      });
    return () => {
      current = false;
    };
  }, []);

  async function submit(body: unknown) {
    setBusy(true);
    setMessage("");
    try {
      const result = await accountRequest<{ message?: string }>(body);
      setAccount(await accountRequest<AccountData>());
      if (
        typeof body === "object" &&
        body &&
        "action" in body &&
        body.action === "change-password"
      ) {
        setRecovery(false);
        history.replaceState(null, "", "/account");
      }
      setMessage(result.message ?? "Account details updated.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "The account request failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section shell account-page">
      <h1>Your Account</h1>
      <p role="status">
        {message || (!account ? "Loading your account…" : "")}
      </p>
      {account && !account.user && (
        <div className="account-card">
          <h2>
            {mode === "recover"
              ? "Reset password"
              : mode === "sign-in"
                ? "Sign in"
                : "Create account"}
          </h2>
          <div
            className="account-modes"
            role="group"
            aria-label="Account access"
          >
            <button
              type="button"
              aria-pressed={mode === "sign-in"}
              onClick={() => setMode("sign-in")}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={mode === "register"}
              onClick={() => setMode("register")}
            >
              Create account
            </button>
            <button
              type="button"
              aria-pressed={mode === "recover"}
              onClick={() => setMode("recover")}
            >
              Forgot password
            </button>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submit({
                action: mode,
                ...Object.fromEntries(new FormData(event.currentTarget)),
              });
            }}
            key={mode}
          >
            <div className="account-fields">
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
              {mode !== "recover" && (
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete={
                      mode === "sign-in" ? "current-password" : "new-password"
                    }
                    minLength={mode === "register" ? 8 : 1}
                    maxLength={128}
                    required
                  />
                </label>
              )}
            </div>
            <button className="button primary" type="submit" disabled={busy}>
              {mode === "recover"
                ? "Send Reset Link"
                : mode === "sign-in"
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>
        </div>
      )}
      {account?.user && (
        <div className="account-layout">
          <div className="account-card">
            <h2>Sign-in details</h2>
            <p>{account.user.email}</p>
            {recovery && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit({
                    action: "change-password",
                    password: new FormData(event.currentTarget).get("password"),
                  });
                }}
              >
                <label>
                  New password
                  <input
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                </label>
                <button
                  className="button primary"
                  type="submit"
                  disabled={busy}
                >
                  Update Password
                </button>
              </form>
            )}
            <div className="actions">
              {account.isAdmin && (
                <Link href="/admin" className="button primary">
                  Open Admin Dashboard →
                </Link>
              )}
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => void submit({ action: "sign-out" })}
              >
                Sign Out
              </button>
            </div>
          </div>
          <div className="account-card">
            <h2>Default delivery address</h2>
            <form
              key={JSON.stringify(account.address)}
              onSubmit={(event) => {
                event.preventDefault();
                void submit({
                  action: "save",
                  ...Object.fromEntries(new FormData(event.currentTarget)),
                });
              }}
            >
              <div className="account-fields">
                {fields
                  .filter((field) => field.name !== "email")
                  .map(({ name, label, ...attributes }) => (
                    <label key={name}>
                      {label}
                      <input
                        name={name}
                        defaultValue={account.address?.[name] ?? ""}
                        maxLength={name === "pin" ? 6 : 160}
                        {...attributes}
                        required={
                          name === "phone" ||
                          ("required" in attributes && attributes.required)
                        }
                      />
                    </label>
                  ))}
              </div>
              <p className="account-country">Country: India</p>
              <div className="actions">
                <button
                  className="button primary"
                  type="submit"
                  disabled={busy}
                >
                  Save Address
                </button>
                {account.address && (
                  <button
                    className="button secondary"
                    type="button"
                    disabled={busy}
                    onClick={() => void submit({ action: "clear" })}
                  >
                    Clear Address
                  </button>
                )}
              </div>
            </form>
          </div>
          <div className="account-card" id="orders">
            <h2>Order history</h2>
            {account.orders?.length ? (
              <ul className="cart-items">
                {account.orders.map((order) => (
                  <li key={order.id}>
                    <div>
                      <strong>{order.id}</strong>
                      <small>
                        {new Date(order.created_at).toLocaleDateString("en-IN")}
                      </small>
                      {order.order_fulfillments.map((fulfilment, index) => (
                        <small key={index}>
                          {fulfilment.tracking_number
                            ? `${fulfilment.carrier ?? "Tracking"}: ${fulfilment.tracking_number}`
                            : fulfilment.status}
                        </small>
                      ))}
                    </div>
                    <span>{order.status.replaceAll("_", " ")}</span>
                    <strong>{money(order.total_paise)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p>You have no orders yet.</p>
            )}
            <Link className="button secondary" href="/cart">
              View Your Cart
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

function PreviewAccount() {
  const saved = useSyncExternalStore(subscribe, snapshot, () => emptyProfile);
  const profile = profileFrom(saved);
  const [mode, setMode] = useState<"sign-in" | "register">("sign-in");
  const [loginNotice, setLoginNotice] = useState("");
  const [profileNotice, setProfileNotice] = useState("");

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = Object.fromEntries(
      fields.map(({ name }) => [name, String(data.get(name) ?? "").trim()]),
    );
    if (fields.some((field) => "required" in field && !values[field.name])) {
      setProfileNotice("Fill in the required contact and address fields.");
      return;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(values));
      window.dispatchEvent(new Event(profileChanged));
      setProfileNotice("Contact and delivery details saved on this device.");
    } catch {
      setProfileNotice("This browser could not save your details.");
    }
  }

  function clearProfile(form: HTMLFormElement | null) {
    try {
      localStorage.removeItem(storageKey);
      window.dispatchEvent(new Event(profileChanged));
      form?.reset();
      setProfileNotice("Saved details cleared from this device.");
    } catch {
      setProfileNotice("This browser could not clear your details.");
    }
  }

  return (
    <section className="section shell account-page">
      <h1>Your Account</h1>
      <nav className="account-nav" aria-label="Account sections">
        <Link href="#sign-in">Sign in</Link>
        <Link href="#delivery-profile">Profile &amp; delivery</Link>
        <Link href="#orders">Orders</Link>
      </nav>
      <div className="account-layout">
        <div className="account-card" id="sign-in">
          <h2>Welcome to KRAK&amp;CO.</h2>
          <div
            className="account-modes"
            role="group"
            aria-label="Account access"
          >
            <button
              type="button"
              aria-pressed={mode === "sign-in"}
              onClick={() => {
                setMode("sign-in");
                setLoginNotice("");
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={mode === "register"}
              onClick={() => {
                setMode("register");
                setLoginNotice("");
              }}
            >
              Create account
            </button>
          </div>
          <p>Account access is in preview. You can still shop as a guest.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setLoginNotice(
                "Account access will open when the store launches. No email was sent.",
              );
            }}
          >
            <label>
              Email address
              <input
                type="email"
                name="loginEmail"
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>
            <button className="button primary" type="submit">
              {mode === "sign-in"
                ? "Continue with email"
                : "Continue registration"}
            </button>
            <p className="account-status" role="status">
              {loginNotice}
            </p>
          </form>
        </div>
        <div className="account-card" id="delivery-profile">
          <h2>Profile &amp; delivery</h2>
          <p>
            Save a contact and default delivery address for this preview.
            Details stay in this browser.
          </p>
          <form key={saved} onSubmit={saveProfile}>
            <div className="account-fields">
              {fields.map(({ name, label, ...attributes }) => (
                <label key={name}>
                  {label}
                  <input
                    name={name}
                    defaultValue={savedValue(profile, name)}
                    maxLength={name === "pin" ? 6 : 160}
                    {...attributes}
                  />
                </label>
              ))}
            </div>
            <p className="account-country">Country: India</p>
            <div className="actions">
              <button className="button primary" type="submit">
                Save Details
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={(event) => clearProfile(event.currentTarget.form)}
              >
                Clear Saved Details
              </button>
            </div>
            <p className="account-status" role="status">
              {profileNotice}
            </p>
          </form>
        </div>
        <div className="account-card" id="orders">
          <h2>Orders &amp; payments</h2>
          <p>
            Order history, tracking, and payment details will be available when
            the store starts accepting orders.
          </p>
          <div className="actions">
            <Link className="button secondary" href="/cart">
              View Your Cart
            </Link>
            <Link className="button secondary" href="/help">
              Get Help
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

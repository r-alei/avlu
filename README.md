# Avlu

Anonymous customer feedback for cafés. A guest scans the QR code on the table, writes a message without signing up, and follows the reply through a private link. Staff handle messages in a shared inbox.

[Türkçe README](README.tr.md)

![Avlu landing page](docs/landing.png)

| Staff inbox | Guest form |
| --- | --- |
| ![Staff inbox with sample messages](docs/inbox.png) | <img src="docs/guest.png" alt="Guest form opened from a table QR code" width="260"> |

## Features

- **QR feedback without an account.** Guests leave no name or phone number.
- **Private tracking link.** The key lives in the URL fragment and is never stored in raw form.
- **Multi-tenant panel.** Businesses, branches and three staff roles, with branch-level access checks on every request.
- **Accounts.** Email or username login, email verification, password reset and single-use invitations valid for seven days.
- **Plans.** Free and premium tiers with self-serve sign-up.

## Stack

| Layer | Technology |
| --- | --- |
| Server | Rust (edition 2024), Axum, Tokio |
| Database | SQLite locally, libSQL/Turso remotely |
| Interface | React 19, TypeScript, Vite |
| Mail | SMTP through Lettre |
| Deployment | Multi-stage Docker image, no Node.js at runtime |

## From Next.js to Rust

The first version ran on Next.js. The server was then rewritten in Rust while the API, database and password hashes stayed compatible, so existing accounts keep working. The same API and browser suites run against both servers. The old code remains in the repository as the behavioural reference.

## Run locally

Needs Rust and Node.js 24.

```powershell
npm ci
Copy-Item .env.example .env.rust   # set ADMIN_EMAIL and AUTH_SECRET
npm run dev                        # http://127.0.0.1:5174
```

Verification emails are not sent in local mode; the link is shown on screen.

## Tests

```powershell
cargo test --manifest-path server/Cargo.toml   # Rust tests
npm test                                       # unit, API and browser flows on a temporary database
npx next typegen; npm run typecheck
```

## Layout

| Path | Contents |
| --- | --- |
| `server/` | Rust server and its tests |
| `frontend/`, `app/ui/` | React interface |
| `app/api/`, `app/lib/` | Original Next.js server |
| `drizzle/` | SQL migrations used by both servers |
| `tests/` | API, tenancy, plan and browser tests |
| `doc/` | Design decisions and working notes (Turkish) |

The interface is in Turkish.

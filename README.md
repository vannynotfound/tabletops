# Tabletop

A responsive frontend for the multi-table API, with account registration, sign-in, and an authenticated dashboard for users, categories, products, and orders.

## Run locally

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

The app uses `https://api-multi-db-tables.onrender.com` by default. To connect a different backend, set `NEXT_PUBLIC_API_URL` in `.env.local`.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/` | signed out | Landing page |
| `/register` | signed out | Creates a regular `user` account |
| `/login` | signed out | Signs in |
| `/dashboard` | admin, user | Overview (admins see store totals, users see their own) |
| `/dashboard/orders` | admin, user | Admins manage every order; users place and manage their own |
| `/dashboard/products` | admin, user | Admins manage; users browse |
| `/dashboard/categories` | admin, user | Admins manage; users browse |
| `/dashboard/users` | admin | Manage accounts and roles |

Signed-in visitors to `/`, `/login` or `/register` go to `/dashboard`; signed-out visitors to any `/dashboard` route go to `/login`. The role comes from `GET /auth/me`, and the API enforces the same rules, so editing the browser's saved session can't unlock anything.

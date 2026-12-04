# DARK FANTASY GAME — FULL VERSION PURCHASE

A Next.js + Supabase dark-fantasy voxel purchase portal with manual UPI QR payment verification (₹299), passwordless Order ID + access key portal, admin dashboard, private order chat, and manual activation-code delivery.

## Setup & Database Migrations
1. Create a Supabase project.
2. In the Supabase SQL Editor, run the migrations in order:
   - `supabase/migrations/001_init.sql`
   - `supabase/migrations/002_completion.sql`
   - `supabase/migrations/003_fixes.sql`
   - `supabase/migrations/004_production_hardening.sql`
   - `supabase/migrations/005_price_299_and_hardening.sql` (updates existing DB price from ₹1,000 to ₹299)
3. Copy `.env.example` to `.env.local` and set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `ADMIN_SETUP_TOKEN`, and `MFA_ENCRYPTION_KEY`.
4. Run `npm install && npm run build`, then `npm start` (or `npm run dev`).
5. Visit `/admin` -> **First-time setup** to create the owner admin account, then remove `ADMIN_SETUP_TOKEN` from production env vars.

## Official UPI QR Image
- The provided official QR image is bundled at `public/payment-qr.png` and displayed directly on `/buy` for the ₹299 payment.
- No fake QR codes or invented UPI IDs are generated.

## One-Time Activation Code Enforcement
- This website records every delivered activation code in `activation_codes` with a `UNIQUE` constraint on both `code` and `order_id`, preventing the same code from ever being issued to two customers on the store.
- **Game Backend Requirement:** True one-time-use enforcement inside the game client/server must be verified by the game owner (Naitik) in the game's activation API/database so that once a player redeems a code in Dark Fantasy Game, that code is atomically marked `USED` and cannot be redeemed again.

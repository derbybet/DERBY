# DERBY | دربی

DERBY is a mobile-first Persian sports betting-style website with English support.

## Live website

- Production site: https://derbybet.pages.dev
- Hosting: Cloudflare Pages
- Source repository: https://github.com/derbybet/DERBY
- Production branch: `main`

## Website sections

- Home: sports, fixtures, match markets and selection slip.
- Sports: football, basketball, volleyball and tennis.
- Live betting interface and match details.
- Competitions: league and tournament tables.
- Profile: account information, notification preferences, prediction history and points.
- Admin: user management, site analytics and administrator activity logs.

## Data and access

- Supabase Auth manages account sessions.
- Supabase Postgres stores profiles, match information, predictions, scores and administrator activity.
- Administrative actions are restricted by database roles and row-level security.
- Live fixtures and match details use the configured Supabase Edge Function and data provider.

## Preview and responsible-use constraints

- The current betting interface uses simulated credits and sample odds only.
- It does not accept deposits, process withdrawals, transfer cryptocurrency or pay winnings.
- Prediction points are not a wallet, stake, prize-payment or cash-conversion system.

## Development and deployment

The public site is static HTML, CSS and JavaScript. No build command is required. Changes pushed to `main` are deployed through Cloudflare Pages.

The Android project is under `android/`. Build artifacts are generated through the repository's GitHub Actions workflow.

## Cost constraint

Keep the project on free tiers during the initial development period. Do not enable paid services, paid hosting or paid domains without the project owner's explicit approval.

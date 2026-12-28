# DERBY | دربی

DERBY is a mobile-first Persian football hub with English support.

## Live website

- Production site: https://derbybet.pages.dev
- Hosting: Cloudflare Pages
- Source repository: https://github.com/derbybet/DERBY
- Production branch: `main`

## Website sections

- Home: match posters, today's fixtures/results, latest published news and videos.
- News: published articles and article detail pages, including inline images and moderated comments.
- Videos: published video library and individual video pages.
- Live scores: date filters, live-only toggle, match details and exact-score predictions.
- Competitions: league and tournament discovery, tables and competition details.
- Profile: account information, notification preferences, prediction history, points and leaderboard.
- Admin: news, video, poster, user, analytics, comment and administrator-activity management.

## Data and access

- Supabase Auth manages account sessions.
- Supabase Postgres stores profiles, published content, posters, predictions, scores and admin activity.
- Public pages only show content with a published status.
- Administrative actions are restricted by database roles and row-level security.
- Live fixtures and match details are retrieved through the configured Supabase Edge Function and its data provider.
- Match footage and highlights must only be published where distribution rights are available.
- Do not publish invented scores, standings, statistics, news or videos.

## Predictions

DERBY supports sports predictions for entertainment and non-cash points only. Exact-score predictions and leaderboard points must not be used as a wallet, stake, prize-payment or cash-conversion system.

## Development and deployment

The public site is static HTML, CSS and JavaScript. No build command is required. Changes pushed to `main` are deployed through Cloudflare Pages.

The Android project is under `android/`. Build artifacts are generated through the repository's GitHub Actions workflow.

## Cost constraint

Keep the project on free tiers during the initial development period. Do not enable paid services, paid hosting or paid domains without the project owner's explicit approval.

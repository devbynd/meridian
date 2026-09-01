# BYND Meta Dashboard Testing Checklist

Use this as a practical walkthrough before calling the app ready. Tick items off as you test them.

## Current Progress

- [x] Ran `npm run build` at least once.
- [x] Finish fixing any remaining build errors.
- [x] Re-run `npm run build` until it completes cleanly.
- [x] Update `npm run lint` for Next.js 16.
- [ ] Fix current lint findings. Latest run: 108 errors and 12 warnings.
- [ ] Begin manual browser QA after the build is clean.

## 1. Setup Checks

- [ ] Confirm `.env` / deployment variables are present:
  - [ ] `DATABASE_URL`
  - [ ] `SHADOW_DATABASE_URL`
  - [ ] `NEXTAUTH_URL`
  - [ ] `NEXTAUTH_SECRET`
  - [ ] `META_APP_ID`
  - [ ] `META_APP_SECRET`
  - [ ] `META_REDIRECT_URI`
  - [ ] `NEXT_PUBLIC_META_APP_ID`
  - [ ] `DASHBOARD_TIME_ZONE`
  - [ ] `CRON_SECRET`, if daily sync is protected
  - [ ] `GOOGLE_ADS_CLIENT_ID`
  - [ ] `GOOGLE_ADS_CLIENT_SECRET`
  - [ ] `GOOGLE_ADS_DEVELOPER_TOKEN`
  - [ ] `GOOGLE_ADS_REDIRECT_URI`
  - [ ] `GOOGLE_ADS_TOKEN_ENCRYPTION_KEY`
  - [ ] `TIKTOK_TOKEN_ENCRYPTION_KEY`
- [x] Run `npm install` if dependencies are not installed.
- [x] Run `npx prisma validate`.
- [x] Run `npx prisma migrate status`.
- [x] Run `npm run lint`.
- [x] Run a final clean `npm run build`.
- [x] Run `npm run dev` and open `http://localhost:3000`.

## 2. Login And Navigation

- [x] Log in with a valid admin user.
- [x] Log in with a regular user.
- [x] Confirm invalid credentials show a useful error.
- [x] Confirm logged-out users get redirected to `/login`.
- [x] Confirm the sidebar opens/collapses on desktop.
- [x] Confirm mobile sidebar/drawer works where present.
- [x] Confirm selecting a client updates dashboard links with `clientId`.
- [x] Confirm pages show a clear "No client selected" state when no client is selected.

## 3. Client Management

- [x] Create a client.
- [x] Edit a client name/status.
- [x] Delete a test client only after confirming related data cleanup is expected.
- [x] Confirm assigned users only see clients they should access.
- [x] Confirm admin-only user management pages are blocked for non-admin users.

## 4. Connections

- [x] Connect a Facebook page through Meta OAuth.
- [x] Confirm the select-page flow works after Meta returns pending pages.
- [x] Confirm connected Facebook and Instagram assets appear in Connections.
- [x] Disconnect/deactivate an asset and confirm dashboard data no longer uses inactive assets.
- [x] Reconnect an asset
- [x] Add or update a GA4 property.
- [x] Connect Google Ads OAuth and choose an account.
- [x] Add/update TikTok Ads account details.
- [x] Test TikTok CSV import mode with a valid CSV/XLSX file.
- [x] Test connection error states by using missing or invalid credentials in a local environment.

## 5. Main Dashboard

- [x] Open `/dashboard?clientId=...`.
- [x] Check Facebook mode.
- [x] Check Instagram mode when the client has Instagram connected.
- [x] Confirm Total Followers is a current snapshot, not date-range dependent.
- [x] Confirm New Followers equals the daily follower chart total.
- [x] Confirm Total Posts changes with the selected date range.
- [x] Confirm Engagement and Page Views/Reach charts render.
- [x] Confirm Recent Posts cards render media, captions, reactions, comments, and timestamps.
- [x] Open a post modal and close it by button, overlay, and keyboard if supported.
- [x] Test `Last 7 days`, `Last 30 days`, `This month`, `All time`, and custom date ranges.
- [x] Test invalid custom date range where start date is after end date.
- [x] Confirm missing-data warnings appear when coverage is partial.
- [x] Click Sync Now and confirm data updates, loading state appears, and sync logs are written.

## 6. Performance Page

- [x] Open `/dashboard/performance?clientId=...`.
- [ ] Check Facebook metrics:
  - [ ] Total Engagements
  - [ ] Total Page Views
  - [ ] New Follows
  - [ ] Engagement Rate
  - [ ] Daily Engagements chart
  - [ ] Daily Page Views chart
- [x] Check Instagram metrics:
  - [x] Accounts Engaged
  - [x] Reach
  - [x] New Followers
  - [x] Engagement Rate
  - [x] Daily Accounts Engaged chart
  - [x] Daily Reach chart
- [ ] Confirm date tabs preserve `platform`, `start`, and `end` query params.
- [ ] Confirm All Time triggers Facebook backfill only when stored history is incomplete.
- [ ] Confirm Instagram All Time is disabled until an earliest available date exists.
- [ ] Confirm "No data yet" appears without broken charts.

## 7. Audience Page

- [ ] Open `/dashboard/audience?clientId=...`.
- [ ] Check Facebook audience growth cards and daily growth chart.
- [ ] Check Instagram audience growth cards and daily growth chart.
- [ ] Confirm Instagram age distribution renders when demographic data exists.
- [ ] Confirm Instagram gender distribution renders when demographic data exists.
- [ ] Confirm Instagram top cities renders when city data exists.
- [ ] Confirm demographic fallback messages appear when Meta does not return breakdown data.
- [ ] Confirm date range validation and partial coverage messages work.

## 8. Meta Ads

- [ ] Open `/dashboard/ads?clientId=...`.
- [ ] Sync Meta Ads data for a recent date range.
- [ ] Confirm campaign list loads summary cards and campaign rows.
- [ ] Open a Meta campaign detail page.
- [ ] Confirm campaign KPI cards, trend chart, ad sets, and ads render.
- [ ] Test campaign date presets and custom range.
- [ ] Test metric customization if available on the page.
- [ ] Preview/export a Meta campaign report.
- [ ] Download the PDF and verify:
  - [ ] Correct campaign name
  - [ ] Correct date range
  - [ ] Selected KPIs only
  - [ ] Charts are visible
  - [ ] Tables are readable
  - [ ] Empty sections are handled cleanly

## 9. Google Analytics Traffic Acquisition

- [ ] Open `/dashboard/traffic-acquisition?clientId=...`.
- [ ] Refresh GA4 data.
- [ ] Confirm sessions, users, conversions, engagement rate, and engagement duration render.
- [ ] Confirm daily trend chart renders.
- [ ] Confirm top sources render.
- [ ] Confirm top landing pages render.
- [ ] Open the traffic acquisition report preview.
- [ ] Download the PDF and verify summary, charts, tables, and date range.

## 10. Google Ads

- [ ] Open `/dashboard/ads/google?clientId=...`.
- [ ] Confirm disconnected state tells the user what is missing.
- [ ] Sync Google Ads when credentials and account are present.
- [ ] Confirm campaign list totals and rows render.
- [ ] Open a Google Ads campaign detail page.
- [ ] Test date presets and custom date ranges.
- [ ] Test trend metric selection, including max selected metric behavior.
- [ ] Test campaign metric customization modal.
- [ ] Open an ad group detail page.
- [ ] Preview/export a Google Ads campaign report.
- [ ] Download the PDF and verify selected KPIs, charts, tables, and ad group data.

## 11. Google Keyword Planner

- [ ] Open `/dashboard/ads/google/keywords?clientId=...`.
- [ ] Create or update keyword settings.
- [ ] Add keywords manually.
- [ ] Import keyword data from file.
- [ ] Sync keyword metrics with Google Ads.
- [ ] Confirm location, category, property/type filters work.
- [ ] Confirm duplicate keywords are handled gracefully.
- [ ] Confirm pending/error/synced metric statuses are readable.

## 12. TikTok Ads

- [ ] Open `/dashboard/ads/tiktok?clientId=...`.
- [ ] Confirm the page shows either API sync mode or report import mode clearly.
- [ ] Import a valid TikTok report file.
- [ ] Confirm invalid files show useful import errors.
- [ ] Confirm campaigns list renders spend, impressions, reach, clicks, video views, and conversions.
- [ ] Open a TikTok campaign detail page.
- [ ] Test `Last 7 days`, `Last 30 days`, `This month`, and custom ranges.
- [ ] Test chart mode and table mode.
- [ ] Test selecting up to 3 trend metrics.
- [ ] Confirm trying to deselect the last chart metric shows a useful message.
- [ ] Test Customize Metrics:
  - [ ] Summary cards
  - [ ] Performance chart
  - [ ] Performance table
  - [ ] Ad group breakdown
  - [ ] Individual ads/assets
- [ ] Test Export Report modal:
  - [ ] Recommended selection
  - [ ] Clear selection
  - [ ] KPI/chart/table toggles
  - [ ] Ad Groups table toggle
  - [ ] Ads table toggle
  - [ ] Disabled Preview when nothing is selected
- [ ] Preview the TikTok campaign report.
- [ ] Download the PDF and verify selected KPIs, charts, daily tables, ad group tables, and ad tables.

## 13. Sync Logs

- [ ] Open `/dashboard/sync-logs?clientId=...`.
- [ ] Confirm Meta sync logs appear.
- [ ] Confirm GA4 sync logs appear.
- [ ] Confirm Google Ads sync logs appear.
- [ ] Confirm TikTok Ads sync/import logs appear.
- [ ] Confirm failed syncs include readable error messages.
- [ ] Confirm logs are ordered newest first.

## 14. Settings

- [ ] Update profile/name and confirm it persists.
- [ ] Change password with valid current password.
- [ ] Try password change with invalid current password.
- [ ] Confirm validation messages are clear.
- [ ] Confirm Meta app setting display is correct.

## 15. API And Data Integrity Checks

- [ ] Confirm every API route that reads client data checks authorization.
- [ ] Confirm regular users cannot access another client's data by changing `clientId` in the URL.
- [ ] Confirm admin-only API routes reject non-admin sessions.
- [ ] Confirm sync endpoints reject missing or invalid `clientId`.
- [ ] Confirm date range validation rejects bad dates and start-after-end ranges.
- [ ] Confirm duplicate syncs update existing rows instead of creating duplicate metrics.
- [ ] Confirm deleting/deactivating clients/assets does not leave dashboards showing stale active data.
- [ ] Confirm encrypted tokens can be decrypted after restart/deploy.
- [ ] Confirm token refresh flows work for Meta and Google Ads.

## 16. Responsive And Visual QA

- [ ] Test desktop width around 1440px.
- [ ] Test tablet width around 768px.
- [ ] Test mobile width around 390px.
- [ ] Confirm no chart, table, modal, sidebar, or button text overlaps.
- [ ] Confirm wide tables scroll horizontally instead of breaking the page.
- [ ] Confirm loading skeletons appear on slow requests.
- [ ] Confirm empty states look intentional.
- [ ] Confirm error banners are readable and do not cover controls.
- [ ] Confirm report pages are print/PDF friendly.

## 17. Browser QA

- [ ] Test Chrome.
- [ ] Test Edge.
- [ ] Test Safari if production users use iPhones/Macs.
- [ ] Test browser refresh on deep links:
  - [ ] Dashboard overview
  - [ ] Performance
  - [ ] Audience
  - [ ] Meta campaign detail
  - [ ] Google campaign detail
  - [ ] TikTok campaign detail
  - [ ] Report preview pages

## 18. Things Left To Do

- [ ] Add automated tests. Suggested starting point:
  - [ ] Playwright smoke tests for login, client selection, dashboard pages, date filters, and report previews.
  - [ ] API tests for auth, date validation, and duplicate sync behavior.
  - [ ] Unit tests for metric formatting, date helpers, CSV/XLSX import parsing, and report selection parsing.
- [ ] Replace the default starter README with real project setup docs.
- [ ] Add an `.env.example` with required variables and notes for local/dev/prod values.
- [ ] Review text encoding issues in UI strings. Some files appear to contain mojibake such as `Ã—`, `â€”`, `Â·`, `â†`, and `âœ“`.
- [x] Decide whether `npm run lint` should keep using `next lint` or switch to the current Next/ESLint command for this Next.js version.
- [ ] Reduce broad `any` usage in shared data-heavy pages and API routes after the feature set stabilizes.
- [ ] Add clear seed data for local QA, including:
  - [ ] Admin user
  - [ ] Regular user
  - [ ] Demo client
  - [ ] Sample Meta daily metrics
  - [ ] Sample GA4 metrics
  - [ ] Sample Google Ads metrics
  - [ ] Sample TikTok campaign/ad group/ad metrics
- [ ] Add a documented staging checklist before production deployments.
- [ ] Add monitoring/logging for failed sync jobs and PDF generation failures.
- [ ] Confirm production cron setup for `/api/jobs/daily-sync`.
- [ ] Add rate-limit and retry expectations for Meta, GA4, Google Ads, and TikTok API calls.
- [ ] Make report PDF generation consistent across Meta, GA4, Google Ads, and TikTok.
- [ ] Confirm all delete/deactivate flows have confirmation UI and cannot accidentally remove production data.
- [ ] Add accessibility QA:
  - [ ] Keyboard access for modals
  - [ ] Focus trapping in modals
  - [ ] Escape-to-close behavior
  - [ ] Visible focus states
  - [ ] Useful aria labels on icon-only buttons
- [ ] Add production deployment documentation.

## 19. Final Pre-Launch Pass

- [ ] Fresh install works from a clean clone.
- [ ] Database migrations apply on a fresh database.
- [ ] Seed script works or is intentionally not required.
- [ ] App builds successfully.
- [ ] Main dashboards work with a real connected client.
- [ ] At least one full Meta sync succeeds.
- [ ] At least one GA4 sync succeeds.
- [ ] At least one Google Ads sync succeeds or disconnected state is validated.
- [ ] At least one TikTok import/sync succeeds.
- [ ] All report downloads create non-empty PDFs.
- [ ] Regular user permissions are verified.
- [ ] Admin permissions are verified.
- [ ] Mobile layout is verified.
- [ ] Production environment variables are verified.

# MERIDIAN Analytics Platform

## User Manual

**Project:** BYND Meta Dashboard  
**Manual version:** 1.2  
**Prepared:** 12 November 2026  
**Audience:** Account managers, marketing teams, and system administrators

This manual explains how to use the features in the current application. The interface uses the name **MERIDIAN Analytics Platform**; some reports and project files use **BYND**.

Use the website address and login details supplied by your system administrator. Connected accounts, available history, and platform permissions determine which data you can see.

### Contents

1. [What the system does](#1-what-the-system-does)
2. [Signing in and out](#2-signing-in-and-out)
3. [Quick start](#3-quick-start)
4. [Navigation and client workspaces](#4-navigation-and-client-workspaces)
5. [Dates, data freshness, and missing data](#5-dates-data-freshness-and-missing-data)
6. [Managing clients](#6-managing-clients)
7. [Connecting accounts and properties](#7-connecting-accounts-and-properties)
8. [Facebook and Instagram analytics](#8-facebook-and-instagram-analytics)
9. [Website traffic acquisition](#9-website-traffic-acquisition)
10. [Meta Ads](#10-meta-ads)
11. [Google Ads campaigns](#11-google-ads-campaigns)
12. [Google keyword list](#12-google-keyword-list)
13. [TikTok Ads](#13-tiktok-ads)
14. [Creating and downloading reports](#14-creating-and-downloading-reports)
15. [Checking sync logs](#15-checking-sync-logs)
16. [Profile and password settings](#16-profile-and-password-settings)
17. [Managing users as an administrator](#17-managing-users-as-an-administrator)
18. [Troubleshooting](#18-troubleshooting)
19. [Metric glossary](#19-metric-glossary)

## 1. What the system does

MERIDIAN brings client reporting into one workspace. You can:

- Review Facebook and Instagram followers, engagement, content, and audience information.
- Analyze website traffic from Google Analytics 4 (GA4), including AI referral traffic.
- Review Meta Ads, Google Ads, and TikTok Ads campaign performance.
- Maintain a client-specific Google keyword research list.
- Choose metrics and download PDF reports.
- Manage client connections, inspect sync activity, and update your account.

Campaign pages are reporting views. Use the relevant advertising platform to launch campaigns or change their budgets, targeting, creatives, and delivery status. The **Daily Budget** in the keyword list is a planning value used by this dashboard.

### Account roles

| Role | Workspace access | User administration |
| --- | --- | --- |
| Admin | All client workspaces | Create, edit, assign, and delete user accounts |
| User | Assigned client workspaces, including clients they create | No access to the Users management page |

Both roles can update their own profile and password. Contact an administrator if a client you need is missing from your workspace list. The sidebar caption **Account Manager** is a display label; it does not identify your permission role.

## 2. Signing in and out

### Sign in

1. Open the application address provided by your administrator.
2. Enter your **Email** and **Password** on the login page.
3. Select **Sign In**.
4. Choose a client workspace after the dashboard opens.

If the application returns you to the login page, sign in again. If the email or password is rejected, check your credentials and contact an administrator if needed. The current login screen has no self-service registration or password reset control.

### Sign out

Select **Log out** at the bottom of the sidebar. If the sidebar is collapsed, use the logout icon; its tooltip reads **Log out**.

## 3. Quick start

For a client that is already set up:

1. Sign in and open **Select Workspace** in the sidebar.
2. Search for and select the client.
3. Open the area you need: **Analytics**, **Traffic Acquisition**, or a platform under **Ads**.
4. Set the reporting dates. For a custom range, select **Apply**.
5. Update the data using that area's **Sync Now** or **Refresh Data** control. For TikTok Ads, the button is on the TikTok Ads page.
6. Check the last sync time and any coverage warnings before interpreting the results.
7. Open a campaign or analytics view for details.
8. Use the report export control, review the preview, and select **Download PDF**.

For a new client, first [create the client](#6-managing-clients), [connect its accounts](#7-connecting-accounts-and-properties), and run the first sync. Administrators can then [assign the client to other users](#17-managing-users-as-an-administrator).

## 4. Navigation and client workspaces

### Select a workspace

1. Open the workspace selector near the top of the sidebar. It shows **Select Workspace** or the current client's name.
2. Enter a name in **Search clients...** if needed.
3. Select the client. The application opens that client's Analytics overview.

The client name and asset count help you confirm the selection. An asset is a connected page, account, or property. Check the workspace again before changing connections or exporting a report.

Selecting a client carries that client into the main reporting navigation. Recheck the platform and reporting dates after switching workspaces. If a page says **No client selected**, choose a workspace from the sidebar.

### Navigation reference

| Menu | Use it to |
| --- | --- |
| Analytics | Switch between Overview, Performance, and Audience for Facebook or Instagram |
| Traffic Acquisition | Review GA4 traffic, sources, and landing pages |
| Ads > Meta Ads | Search Meta campaigns and open their performance details |
| Ads > Google Ads > Campaigns | Review Google campaigns, ad groups, keywords, and ads |
| Ads > Google Ads > Keyword List | Research and compare keyword opportunities |
| Ads > TikTok Ads | Review TikTok campaigns and performance |
| Connections | Manage properties, advertising accounts, and connection status |
| Sync Logs | Check recent sync, import, and connection activity |
| All Clients | Add, search, edit, and delete clients |
| Users | Manage logins and client assignments; administrators only |
| Settings | Update your name or password and view application information |

Use the arrow on the desktop sidebar to collapse or expand it. On smaller screens, use the menu button to open navigation, then select a destination or close the drawer. Wide tables may require horizontal scrolling.

## 5. Dates, data freshness, and missing data

### Choose a reporting range

Many pages provide **Last 7 days**, **Last 30 days**, and **This month**. Analytics views and the TikTok campaign list also provide **All time** where history is available.

To use a custom range:

1. Enter the start date and end date.
2. Make sure the start date is on or before the end date.
3. Select **Apply**.
4. Confirm the displayed reporting period before reading or exporting the results.

Use the actual dates shown on the page when comparing reports. Date presets do not have identical end-date behavior across every module; for example, TikTok campaign-list presets end on yesterday. Platform reporting time zones can also affect day boundaries.

### Filtering and syncing are different actions

Changing the dates changes the requested reporting period. It does not guarantee that all the requested history has already been collected.

| Area | Update control | What to expect |
| --- | --- | --- |
| Facebook/Instagram Analytics | Sync Now on Overview | Updates the selected social platform's data |
| Meta Ads | Sync Now on the campaign list | Requests the dates currently applied on the Meta Ads page |
| Traffic Acquisition | Refresh Data | Pulls GA4 data for the applied dates |
| Google Ads campaigns | Sync Now on the campaign list | Pulls Google Ads data for the applied dates |
| Google Keyword List | Sync Metrics or Sync Selected | Refreshes keyword research metrics |
| TikTok Ads | Sync Now on the campaign list | Requests the latest 30 completed days, regardless of the viewing filter |

Wait for the update to finish and check the result message. Updating one area does not refresh every other platform. Scheduled updates depend on deployment configuration; use the displayed sync time to judge freshness.

### Read coverage messages

- **All time** means the history available to this dashboard. It does not guarantee the account's complete lifetime history. Facebook may attempt to retrieve additional history where supported.
- **All time** can be disabled until usable history is available. Performance may use the dates for which both engagement and views/reach are available.
- A partial-coverage message means some dates or metrics are missing. Analytics charts can leave missing days blank.
- **No data yet**, **N/A**, and a blank chart do not necessarily mean performance was zero. Check the connection, dates, and latest sync.
- A reported zero can be a valid platform result. Read the explanation beneath the card before treating it as missing data.
- Instagram live insight requests support up to 30 completed reporting days in this application. Longer ranges use stored daily history and show availability warnings where needed.
- Instagram's backfill operation supports the latest 90 completed days. This is separate from the shorter live-insights request window; older stored records may still be displayed if available.

Instagram period totals and daily chart sums can differ because period-level reach and engaged-account counts can count accounts differently from daily figures. Follow the page's coverage and calculation notes when comparing them.

### Understanding a page before sharing numbers

1. Check the selected client in the sidebar. The same advertising platform may be connected to more than one client; each workspace has its own saved data.
2. Check the platform and the account or campaign name. Meta Ads, Google Ads, TikTok Ads, and Google Analytics measure different things.
3. Check the displayed start and end dates. A date filter chooses which saved records to display. It does not always start a new API request.
4. Check the last sync and any warning or empty-state message. The displayed sync time is when the application last recorded a sync, not proof that every day of your selected range is available. TikTok's timestamp may also reflect an older-history batch.
5. Use the platform-specific update control and wait for its result. If you still see missing days, ask an administrator to check the account's permissions, the selected dates, the platform's history availability, and Sync Logs.

An empty or partial period can have several causes: no activity, incomplete collection, a permission problem, an unavailable platform metric, or a failed sync. Do not tell a client that the performance was zero until the source and coverage are confirmed.

## 6. Managing clients

### Add a client

1. Open **All Clients**.
2. Select **+ Add Client**.
3. Enter the client's name.
4. Select **Add**.
5. Confirm the client appears in **Active Clients**.

A client created by a regular user is assigned to that user automatically. Administrators can assign additional users through **Users**.

Use **Search clients...** to narrow the list. Use the row-count and pagination controls when there are multiple pages of clients.

### Edit a client

1. Find the client in **All Clients** and select **Edit**.
2. Change **Client Name**.
3. Select **Save Changes**.

The edit dialog also lists connected assets:

- **+ Add Asset** starts the Meta authorization and asset-selection flow.
- **Remove** removes the selected asset's link to the client after confirmation. Its data stops appearing through that link.

Use **Connections > Disconnect** when your intention is to pause a connection while retaining its history.

### Delete a client

Select **Delete** on the client's row and read the confirmation carefully. The application warns that the client and related data will be permanently deleted. Export any reports you need and have your administrator review the deletion before proceeding. There is no restore control in the interface.

## 7. Connecting accounts and properties

Select the correct workspace before opening **Connections**. You need access to the external accounts you intend to connect. Saving an account ID alone does not grant the application permission to read it.

### Understand access before you start

Think of a connection as three separate doors. You need all three to open the correct client's data:

1. **Your dashboard login:** An administrator creates your MERIDIAN user account. A regular user must also be assigned to the client workspace. Being an administrator in MERIDIAN does not automatically give you permission in Meta, Google, or TikTok.
2. **The client's account:** The client, or the person who administers that platform account, gives the correct person or organization access to the specific page, property, or ad account. An invitation may need to be accepted. Account IDs identify assets; they do not grant access.
3. **The application's authorization:** MERIDIAN's administrator configures the relevant platform integration. When the workflow asks you to sign in and approve access, use an account that can access the client's asset and review the permissions requested. Approval is separate from access granted by the client.

You do not always need to be the owner or an administrator of the client's account. You do need sufficient permission for the requested reporting, and the platform may require an administrator to grant that permission or approve a business-to-business link. Ask for the least access that works. Do not ask the client for their password or one-time security code; each person should use their own login.

Before opening Connections, identify the client, the platform and the asset's name and ID. Confirm you can see that asset when signed into the platform with the account you intend to authorize. If you cannot, ask the client's platform administrator to invite you or share the asset with the appropriate business. Then accept the invitation and check again. Platform menus and permission labels can change.

### Facebook and Instagram prerequisites

- You need your own Facebook login and access to the client's Facebook Page and its insights. A Page owner or someone with sufficient control can grant the necessary Page or business asset access.
- If the client manages assets in Meta Business Portfolio, ask a person with appropriate business control to add you or share the specific assets with your organization and assign the necessary permissions. Simply being in a portfolio does not automatically mean you can access every asset; other account arrangements are possible.
- For Instagram reporting, confirm the client has a professional Instagram account connected to the relevant Facebook Page and that the authorizing Facebook user can access the relevant Page and Instagram asset. Ask the client's Meta administrator to check the link if the account is missing.
- The dashboard administrator must have configured the Meta app, callback and required permissions. If Meta asks for verification, an app review, or extra permissions, the administrator must resolve that before the connection can work.
- **Check:** Sign in to Meta with your own account and verify that you can open the client's Page and, where applicable, the connected Instagram account. During authorization, select the intended assets. A missing asset is a reason to check access, not to connect a different client.

### Google Analytics 4 prerequisites

- The client needs an existing Google Analytics 4 property that is collecting data for the intended website or app. A property is the Google Analytics container that holds the reporting data.
- Ask a GA4 property administrator for the **numeric Property ID** and to grant the dashboard's Google credential access to that property. The application uses the server's Google Application Default Credentials; signing in to MERIDIAN or entering the ID does not grant those credentials access.
- A GA4 administrator can assign a Viewer role or another appropriate role for reading data, subject to the property's restrictions and the reports needed. Ask the dashboard administrator which Google account or service-account email is actually used by the deployment; do not guess or post credential files in chat.
- **Check:** The property administrator can confirm the deployment identity is listed in the property's access management. After saving the Property ID in MERIDIAN, run Refresh Data for a period with known activity.

### Meta Ads prerequisites

- The client needs a Meta advertising account with campaigns or historical activity to review. Obtain its ad account ID and a recognizable account name.
- The Meta login used to authorize the connection must be able to read that specific advertising account. If the account belongs to a client's Business Portfolio, ask a person with sufficient control to assign the appropriate ad-account access to your user or organization.
- The dashboard's Meta app and permissions must be configured by its administrator. A Meta Page connection and an ad-account connection are related to the same platform but are separate assets; seeing the Page alone does not establish access to the ad account.
- **Check:** Open Meta Ads Manager with the same login and confirm that you can select the client's ad account and view its campaigns. Save the correct ID in MERIDIAN and run Sync Now.

### Google Ads prerequisites

- The client needs a Google Ads account. Ask for its 10-digit Customer ID, shown in Google Ads, and confirm the account name. If the organization uses a Google Ads manager account, also ask whether the client's account is linked and whether a Manager Account ID is needed.
- Sign in with your own Google account that has suitable reporting access to the client account, either directly or through an appropriately linked manager account. A client administrator or authorized manager can arrange an invitation or link. Google offers read-only access for viewing campaigns and reports; email-only access is not equivalent to reporting access.
- MERIDIAN's administrator must configure Google OAuth, the API and the Cloud project's access level. The current application code also checks for `GOOGLE_ADS_DEVELOPER_TOKEN`; the maintainer must account for this application requirement even though Google's platform has changed its developer-token policy.
- **Check:** In Google Ads, verify the correct customer account is visible under the account you will authorize. In MERIDIAN, connect Google, enter the matching Customer ID, save it, then sync a known active period.

### TikTok Ads prerequisites

- The client needs a TikTok Ads advertiser account. The person authorizing MERIDIAN needs a TikTok for Business login with access to that specific advertiser. A TikTok personal or organic profile alone is not proof of advertiser access.
- If your organization's login cannot see the client's advertiser in TikTok Ads Manager or Business Center, ask the client's Business Center or advertiser administrator to share the account or grant the necessary advertiser access. Accept any invitation and verify the correct advertiser appears. The required level can depend on the account and permissions requested.
- The organization operating MERIDIAN needs an approved TikTok developer profile and app with the relevant ads-management and consolidated-report permissions. The MERIDIAN administrator configures the app ID, secret, exact registered callback URL and token encryption key. Individual dashboard users do not each need to create their own developer app.
- During connection, TikTok asks the signed-in advertiser to authorize the application. Review the requested permissions, choose the client's advertiser in MERIDIAN, and save it. If authorization expires before completion, start the connection again.
- **Check:** Open TikTok Ads Manager using the same TikTok for Business login and confirm the client advertiser appears. Then connect it in MERIDIAN and check a period when the client actually had ad activity.

### Who can help?

The **MERIDIAN administrator** manages dashboard users, workspace assignments and the application's platform credentials. The **client's platform administrator** controls access to their Page, property or advertising account. They may be different people. Ask the relevant administrator for the asset name, ID and appropriate access; do not include passwords or tokens in the request.

Official references: [Meta Page access](https://www.facebook.com/help/289207354498410), [Google Analytics roles](https://support.google.com/analytics/answer/9305587), [Google Ads access levels](https://support.google.com/google-ads/answer/9978556), and [TikTok advertiser authorization](https://business-api.tiktok.com/gateway/docs/index?doc_id=1738373141733378).

### Facebook and Instagram

1. Open **All Clients** and find the client.
2. Select **Connect Facebook**, or **Reconnect Facebook** for an existing connection. You can also use **Edit > + Add Asset**.
3. Complete Meta's sign-in and authorization screens using an account with access to the required assets.
4. On **Select Assets**, choose the Facebook and Instagram assets to connect to this client.
5. Select **Connect [number] Selected Assets**.
6. Select the workspace and open **Connections** to confirm the assets appear.
7. Open **Analytics**, choose the platform, and select **Sync Now**.

The selection screen lists the assets returned by Meta, including available Instagram accounts associated with pages. If the required asset is absent, ask the account owner or administrator to check external account access and authorization, then reconnect.

**Token Health** shows the Meta token status, expiry date when available, and last refresh. The application handles token refresh automatically. Reconnect if authorization is required or a token-related sync error persists.

### Google Analytics 4

1. In **Connections**, find **Google Analytics 4**.
2. Enter the numeric **GA4 Property ID**, such as `123456789`.
3. Enter a **Property Name** to identify the website.
4. Select **Save GA4 Property** and check the confirmation message.
5. Open **Traffic Acquisition**, apply dates, and select **Refresh Data**.

Use the numeric GA4 property ID in this field. A website URL or a measurement ID beginning with `G-` is a different identifier. The deployment's Google Analytics credentials must have access to the property; ask the system administrator to arrange this if refresh fails.

### Meta Ads

1. Complete the client's Meta authorization if it has not already been set up.
2. In **Connections > Meta Ads**, enter **Ad Account ID**, for example `act_1234567890`.
3. Enter the **Account Name**.
4. Select **Save Ad Account**.
5. Open **Ads > Meta Ads** and select **Sync Now**.

The authorized Meta account must be able to read the advertising account.

### Google Ads

1. In **Connections > Google Ads**, select **Connect Google Ads**.
2. Complete Google's sign-in and consent screens with an account that can access the client's advertising account.
3. After returning to the application, confirm **Google authorized** and check the connected Google email.
4. Enter the client's **Customer ID**, for example `123-456-7890`, and **Account Name**.
5. If access uses a manager account, enter its **Manager Account ID**. This field is optional when no manager account is needed.
6. Select **Save Google Ads Account**.
7. Open **Ads > Google Ads > Campaigns**, apply dates, and select **Sync Now**.

The account-save button is disabled until Google authorization is present. Use **Reconnect Google Ads** if you need to renew authorization. A missing API configuration message requires help from the system administrator.

### Connect TikTok Ads

1. Complete the TikTok prerequisites above and select the correct client workspace.
2. Open **Connections** and select **Connect TikTok Ads**.
3. Sign in with a TikTok for Business account that has access to the client's advertiser. Review and confirm the permissions requested.
4. Back in MERIDIAN, choose the correct advertiser in the dropdown and select **Save Account**.
5. The application starts an initial sync after the advertiser is saved. Open **Ads > TikTok Ads** to review the data. You can select **Sync Now** there to refresh recent data; no sync dates are entered in Connections.

The application administrator registers the exact callback URL with TikTok and configures the app credentials. The local development example is `http://localhost:3000/api/tiktok-ads/oauth/callback`; production requires its own correct registered URL. Do not share secrets or tokens in chat.

### Disconnect or reconnect an asset

1. Find the asset in **Connections > Connected Assets**.
2. Select **Disconnect**.
3. Review the asset and the dialog's explanation. Advertising accounts may show the number of active campaigns currently reporting.
4. For a normal disconnect, leave the permanent-revoke checkbox unchecked and select **Confirm Disconnect**.

A normal disconnect pauses new syncing and keeps previously stored history. Disconnected assets are excluded from active reporting, so retained history may not be visible until the asset is reconnected.

To remove stored authorization, select **Permanently revoke API credentials instead**, type `DISCONNECT`, and select **Permanently Revoke**. Reconnecting may then require fresh authorization or a new token.

Use **Reconnect** on an inactive asset to restore it. Complete any authorization flow requested, then run a new sync. Status labels such as **Expired**, **Revoked**, or **Authorization required** indicate that credentials need attention; a connected status alone does not confirm that reporting data is current.

## 8. Facebook and Instagram analytics

Open **Analytics** and choose **Facebook** or **Instagram** from the available platform controls. Platform availability depends on the selected client's assets.

The **Overview**, **Performance**, and **Audience** tabs provide different views of the same client. Switching between these tabs preserves the selected platform and reporting dates.

### Overview

1. Select the platform and dates.
2. Select **Sync Now** if the data needs updating.
3. Read the headline cards and their notes.
4. Review the engagement/views or reach chart and **Daily New Followers**.
5. Scroll to **Recent Posts** and select a post to inspect its details.

| Card | How to read it |
| --- | --- |
| Total Followers | Current follower snapshot; changing the reporting dates does not change it into a historical total |
| New Followers | Sum of the nonnegative daily follower values shown in the selected range; not net follower change after unfollows |
| Total Posts | Post count for the selected period; read the card's note for pagination or availability limits |
| Page Views / Reach | Facebook page views or Instagram reach, subject to the coverage shown |

The summary also provides audience-growth, engagement-trend, and content-activity indicators where there is enough data. Recent post cards can show media, captions, reactions, comments, and timestamps. Use the close control to leave a post dialog.

### Performance

Review the daily trend charts alongside the summary cards:

| Facebook | Instagram |
| --- | --- |
| Engagements | Accounts Engaged |
| Page Views | Reach |
| New Follows | New Followers |
| Engagement Rate | Engagement Rate |

The Performance page calculates Facebook engagement rate as engagements divided by page views, multiplied by 100. For Instagram, it uses accounts engaged divided by reach, multiplied by 100. These definitions can differ from other reporting tools.

### Audience

Review total followers, new followers, average daily growth, and the daily growth chart. Average daily growth uses the available daily follower records, so check coverage before comparing periods.

Instagram also provides **Age Distribution**, **Gender Distribution**, and **Top Cities** when Meta supplies these breakdowns. These are current audience snapshots with available snapshot dates; selecting an earlier reporting range does not turn them into historical demographics. If the platform does not return a breakdown, the page displays an explanation instead.

### What the charts and post section mean

- **Engagement and views/reach chart:** Plots available daily interaction and page-view or reach data. The labels differ between Facebook and Instagram. An empty point can mean data was not supplied for that day.
- **Daily New Followers / follower growth chart:** Displays available daily follower additions. It is not the same as the current Total Followers snapshot, and it does not subtract unfollows to give net growth.
- **Recent Posts:** Shows posts returned for the chosen account and period. Open an item for its available media and engagement details. A missing post or an incomplete list does not prove no post was published; check the page's availability note and the source platform.
- **Performance charts:** Show daily values for the selected period. The summary cards and charts have different purposes: a card summarizes a metric, while a chart helps identify when it changed.
- **Audience breakdowns:** Show available age, gender, or city snapshots. They are not necessarily historical demographic figures for the selected period, and availability depends on the platform.

## 9. Website traffic acquisition

Before using this area, [connect a GA4 property](#7-connecting-accounts-and-properties).

1. Select a workspace and open **Traffic Acquisition**.
2. Apply the reporting dates.
3. Select **Refresh Data** and wait for completion.
4. Check **Last Analytics Sync**.
5. Set **Traffic Type**, **Source**, and **Medium** as needed.
6. Review the summary cards, trend chart or daily table, **Top Sources**, and **Top Landing Pages**.

Traffic types include **All Traffic**, **AI Traffic**, **Organic Search**, **Social**, **Direct**, **Referral**, and **Paid**. Source and medium filters narrow the results further. Return them to **All Sources** and **All Mediums** when broadening your review.

Available metrics include sessions, users, engaged sessions, engagement rate, average engagement time, and key events. Average engagement time is calculated per session in this dashboard.

Select between one and three available metrics to compare in the trend chart. Use **Customize Metrics** to choose the summary cards, trend choices, daily table columns, and columns in the sources and landing-pages tables, then save your changes.

The traffic filters also carry into the report preview. Confirm them before using **Export Report**.

### What each traffic section shows

| Section | What it tells you |
| --- | --- |
| Date range | The period used for the report. Apply dates before refreshing; check the displayed dates before comparing with GA4. |
| Traffic Type | Groups traffic into categories such as Organic Search, Social, Paid, or AI Traffic. All Traffic removes this category filter. The categories are the application's classifications of source and medium. |
| Source and Medium | Source identifies where the visit came from; medium describes the acquisition method. These filters narrow the selected traffic type further. |
| Sessions | The number of sessions returned by GA4 for the selected dates and filters. A session is a visit-like period of activity, not necessarily a unique person. |
| Users | The user metric returned and aggregated by the dashboard. Do not assume that adding daily user counts gives a deduplicated unique-user total for the whole period. |
| Engaged Sessions | Sessions GA4 classified as engaged. |
| Engagement Rate | Engaged sessions divided by sessions, expressed as a percentage in this dashboard. |
| Average Engagement Time | Recorded engagement duration divided by sessions in this dashboard. |
| Key Events | Events marked as key events in the GA4 property, as returned to the application. Their meaning depends on the client's configuration. |
| Traffic trend / daily table | Chart or table of available values over time. Select one to three metrics for chart comparison. |
| Top Sources | A breakdown of traffic by source and medium for the applied filters. |
| Top Landing Pages | Pages where sessions began, using the landing-page values returned by GA4. |

**Refresh Data** retrieves GA4 data for the applied dates; changing a traffic filter is a viewing action. **Customize Metrics** changes which metrics appear in the screen sections. **Export Report** prepares a separate report based on the report selections and current filters.

## 10. Meta Ads

### Find a campaign

1. Select the client and open **Ads > Meta Ads**.
2. In the date row, select **7D**, **30D**, or **90D**, or enter Start and End dates and select **Apply**. The preset periods end yesterday. The text under **All Campaigns** confirms the applied period in words.
3. Check **Last Ads Sync**. To request Meta data for the applied period, select **Sync Now** and wait for the result. Applying a date filter alone only changes what saved data is displayed.
4. Review the summary cards, then use **Search Campaigns** to find a campaign by name or ID. Search changes the campaign list; the summary cards still describe the account's applied period, not only the search matches.
5. Select a campaign to open its details. The applied dates are passed to the campaign page.

### Read the Meta Ads summary cards

These cards are above the search bar. The period shown under **All Campaigns** is the period used for the performance totals. Campaigns with no delivery in that period can still appear in the list because the app keeps a catalog of known campaigns.

| Card | What it shows |
| --- | --- |
| Campaigns | The number of campaigns in the displayed account's campaign catalog. It can include campaigns with no delivery in the chosen period. It does not change when you type a search. |
| Active | How many listed campaigns have an Active status in the saved data used by the page. Status is subject to the last data received; it is not a live confirmation of delivery. |
| Spend | The sum of saved campaign spend for the applied period, shown in the account currency. Check the currency and data coverage before sharing. |
| Impressions | The total number of times the campaigns' ads were shown in the applied period. One person can generate multiple impressions. |
| Clicks | The total clicks reported by Meta for the applied period. This is not necessarily the same as link clicks or completed conversions. |
| Results | The sum of results saved for the campaigns in the applied period. The result type can vary by campaign objective, so a combined total is not always a single comparable action. Check the campaign details and Meta Ads Manager. |

The note under **All Campaigns** reminds you that totals depend on data synced for the period. A valid date selection does not prove all of that period is available. The application has historically defaulted to a recent sync window when dates are omitted, while the current Meta Ads page sends its applied dates when you press Sync Now. Meta may still restrict or return incomplete historical data.

### Read the campaign list

Each row represents a campaign. **Campaign** shows its name and ID; **Status** is the saved status; **Objective** describes the campaign's goal; and the remaining columns show its saved performance for the applied dates. **Reach** and **Impressions** are different: reach is an audience measure, while impressions count displays. The list also shows clicks, CTR, and CPC. CTR is clicks divided by impressions; CPC is spend divided by clicks in the page's calculations. Check the click type when comparing with Meta.

Click or tap a campaign row to open its details. On smaller screens the same information is shown in individual campaign entries rather than a wide table. If the search produces no matches, clear it; if there are no campaigns or the values look incomplete, confirm the client, connection, reporting dates, and sync result.

### Review campaign performance

1. Choose **Last 7 days**, **Last 30 days**, **This month**, or apply custom dates.
2. Review the campaign's summary cards.
3. Use the **Chart** and **Table** views to inspect daily performance.
4. Select up to three trend metrics to compare. Keep at least one selected.
5. Review the **Ad Sets** and **Ads** breakdowns where data is available.

Metrics can include spend, reach, impressions, frequency, clicks, link clicks, messaging conversations started, new messaging contacts, CTR, CPC, cost per result, and CPM. Available values depend on the campaign and the data returned by Meta.

Use **Customize Metrics** to choose metrics separately for summary cards, the performance chart, the daily table, ad sets, and ads. Select **Save Changes** to apply them or **Reset to default** to restore the initial choices.

Use **Export Report** to prepare a campaign report. Report contents are selected separately from the metrics displayed on the dashboard.

## 11. Google Ads campaigns

### Review the campaign list

1. Select the client and open **Ads > Google Ads > Campaigns**.
2. If the account is disconnected, complete the setup in **Connections**.
3. Apply the reporting dates, then select **Sync Now**.
4. Review the account totals and campaign rows.
5. Search for a campaign. Search can match its name, ID, status, or channel type.
6. Select a campaign to open its details.

### What the Google Ads campaign page shows

- **Account and Customer ID:** Identify the Google Ads account being reported. Confirm these belong to the selected client before reading the numbers.
- **Last Google Ads Sync and Sync Now:** Show the saved sync time and request an update for the applied date range. A successful sync does not guarantee that Google returned every possible historical value.
- **7D, 30D, 90D, Start, End, and Apply:** Select the reporting period. The presets use completed days ending yesterday. For a custom period, set both dates and select Apply. The period shown above the campaign list is the applied period, not necessarily the last dates typed into the inputs.
- **Campaigns:** The number of campaigns returned for the selected period. **Active** counts returned campaigns whose saved status is active or enabled. Neither card is a live delivery guarantee.
- **Spend:** Total saved Google Ads cost for the applied period, formatted in the account's currency. **Impressions** count displays; **Clicks** count reported ad clicks; **Conversions** count actions tracked as conversions in the Google Ads account. Conversion definitions depend on the client's setup.
- **Search Campaigns:** Narrows the list by name, ID, status, or channel type. It does not recalculate the account summary cards. Clear the search to show all returned campaigns again.
- **All Google Campaigns:** Lists campaigns and their available metrics for the period. Select a campaign for its charts and ad groups. An empty list can mean no saved rows for the period, missing permissions, or no activity; it is not proof that the account has never had campaigns.
- **Campaigns and Keyword List tabs:** Campaigns reports actual advertising performance. Keyword List is a separate research and planning tool; its search volume and bid estimates are not campaign results.

The list uses data stored by the dashboard for the selected range. If a date period is older than the stored history, run Sync Now for that range and inspect the result, subject to Google API access and data availability.

### Review a campaign and ad group

On the campaign detail page:

1. Choose a preset or apply custom dates.
2. Review the KPI cards and daily performance in **Chart** or **Table** view.
3. Select between one and three trend metrics for comparison.
4. Review **Ad Groups** and open an ad group for its **Keywords** and **Ads** breakdowns.
5. Use the back link to return to the campaign or campaign list.

Metrics include spend, impressions, clicks, conversions, conversion value, CTR, CPC, and cost per conversion. Conversion results depend on tracking configured in the connected Google Ads account.

**Customize Metrics** lets you select the campaign's summary, chart, daily table, and ad-group metrics. Ad-group detail pages also let you customize their summary, keyword, and ad metrics. Save the selections before reviewing the resulting layout.

The research list under **Keyword List** is separate from the performance keywords shown inside a campaign's ad group.

## 12. Google keyword list

Open **Ads > Google Ads > Keyword List**. This area stores keyword research and retrieves historical metrics through the client's Google Ads connection.

### Configure the list first

1. Select **Settings**.
2. Under **Primary classification**, choose whether to use a classification, set its label, and add its options. The default label is **Property**; you can use another label such as Product or Service.
3. Under **Google search location**, search for a country, city, or region and add the appropriate result to **Saved locations**. At least one saved Google search location is required.
4. Under **Keyword classification**, enable or disable the field, set its label, and add its options. The default label is **Type**.
5. Check the **Google API defaults** for language and search network. Have your administrator confirm these values if you are unsure.
6. Select **Save Settings**.
7. Set **Daily Budget** under **Filters & Budget** and select **Save** if you want to use the affordability comparison.

Each enabled classification needs at least one option. The location must come from the configured Google search locations; typing a location name into an import file does not configure it.

### Add or edit a keyword

1. Select **Add Keyword**.
2. Choose the classifications and location.
3. Enter the **Keyword**.
4. Select **Save Keyword** and wait while the application retrieves Google metrics.
5. Review the saved row and its **API Status**.

Use the row's edit control to update an existing keyword. A duplicate-entry message means the application recognized an existing matching entry and did not create another copy. Use the delete control only when you intend to remove the entry, then confirm the deletion.

### Sync, filter, and select

- With no rows selected, **Sync Metrics** refreshes the client's keyword list.
- Select row checkboxes to use **Sync Selected**.
- The header checkbox selects the rows on the current page. It does not select every page of results.
- Use the classification, location, and search filters to narrow the list.
- Use the selected-only view to inspect your selection, or clear the selection before returning to the full list.
- Use **Customize Metrics** and **Save Metrics** to choose columns. These display choices are saved in the current browser for the selected client.

### Import keywords

**Importing replaces the selected client's existing keyword list.** The current file picker starts the import when you choose a file; there is no separate review-and-confirm step. Export the existing full list first if you need a copy.

1. Check the selected workspace and its keyword settings.
2. Prepare a `.csv` or `.xlsx` file with a header row and a **Keyword** column.
3. Include location and classification columns to make each entry explicit. The importer recognizes the configured field labels and common names such as **Property**, **Country**, and **Type**.
4. Make sure every location used in the file matches a saved location in Keyword Settings. Missing classifications or locations can use the first configured option.
5. For a straightforward XLSX import, use a sheet named **Keywords**, or put the list on the first sheet.
6. Select **Import**, choose the prepared file, and wait for the result message. Google metrics are retrieved during the import.
7. Check the resulting rows, locations, classifications, and API statuses.

Example CSV using the default field labels:

```csv
Keyword,Property,Country,Type
example product online,Example Product,Australia,Commercial
```

For this example, configure **Example Product**, the **Australia** search location, and **Commercial** before importing. The import reads the keyword classifications and retrieves metrics from Google; it is not a general way to overwrite research metrics with arbitrary spreadsheet values.

### Export keywords

Select **Export** to download `google-keyword-list.csv`. Export includes the rows in the current filtered view, or the selected-only view when enabled, across its pages. Clear filters and leave selected-only mode before exporting the entire list. Export includes the research metrics even if some metric columns are hidden on screen.

### Read the research metrics

| Metric or status | Meaning in this system |
| --- | --- |
| Avg. Monthly Searches | Google's average monthly search figure |
| 12M Volume | Uses the average monthly search figure; it is not the sum of 12 months |
| 3M Volume | Average of the recent monthly search values available, up to three months |
| Change / Trend | Compares 3M Volume with 12M Volume; trends are Increasing, Decreasing, Stable, or No data |
| Competition / Competition Index | Google's competition measures for the chosen targeting |
| Low Bid / High Bid | Google's low and high top-of-page bid estimates |
| % Budget | High Bid divided by the entered Daily Budget |
| Affordability | Classifies that budget ratio as Affordable, Manageable, Expensive, or Very expensive |
| Synced | Google returned usable research data |
| Insufficient data | The request returned no usable research metrics for the keyword |
| Pending | Metrics have not completed a successful retrieval |
| Error | A retrieval failed; check the message and Google Ads connection |

Budget comparisons are planning indicators. Editing this Daily Budget does not change a Google Ads campaign budget.

## 13. TikTok Ads

TikTok Ads displays saved campaign data for the selected workspace. A connected advertiser is required for new API data. The old report-upload controls have been removed; this does not delete historical rows that were previously imported.

### Sync and review

1. In **Connections**, confirm the correct advertiser is connected to the selected client.
2. Open **Ads > TikTok Ads**. Connecting an advertiser starts an initial background sync; if you need to refresh recent data, select **Sync Now** on this page. It requests the latest 30 completed days, not the dates selected in the viewing filter.
3. Wait for the result. An update with no campaign rows can mean TikTok returned no activity for the requested period; it does not necessarily mean the connection failed.
4. The **All time** filter displays history already stored by the dashboard, not necessarily all history in TikTok. Use **7D**, **30D**, **90D**, or Start, End, and Apply to narrow the view. No sync dates are entered in Connections.
5. Open a campaign to inspect daily metrics and, where returned and synced, its ad groups and ads. Compare dates, currency and metric definitions with TikTok Ads Manager before distributing results.
6. Select **Export Report** on a campaign detail page to prepare a PDF.

### What each TikTok Ads section shows

- **Sync Now:** Refreshes recent TikTok data for the latest 30 completed days. Changing the page's viewing dates does not change that sync window. During an update, the button displays **Syncing** and becomes unavailable until the request finishes.
- **Date row:** Selects the period shown in the cards and campaign list. **All time** means all available saved campaign history, not the advertiser's guaranteed lifetime history. The written-out period under **All Campaigns** confirms the dates being displayed.
- **Campaigns and Active:** Count campaigns returned for the chosen period and those with an enabled or active saved status. They are not a guarantee that a campaign is delivering at this moment.
- **Spend:** Adds saved campaign spend for the viewing period. The application attempts to obtain the advertiser's actual currency from TikTok. If it cannot obtain a currency, it says **currency unavailable** rather than assuming a currency; confirm the account and retry or contact an administrator.
- **Impressions:** Times ads were shown. **Clicks:** destination clicks saved for the selected period. **Conversions:** conversion actions reported by TikTok for the account's configuration. A click, a conversion, and a view are different events.
- **Search Campaigns:** Filters the displayed campaign names, IDs, statuses, and objectives. It does not change the summary card totals.
- **All Campaigns:** Shows the campaign name, ID, saved status, objective, and budget when available. Select a campaign to view daily details, ad groups, ads, and report export controls. The note below the reporting period reminds you that the result depends on what has been synced.
- **Last updated:** Indicates when a TikTok data sync last saved data. This timestamp can reflect an older-history batch; it does not by itself guarantee that the latest reporting period is complete. Use Sync Logs to investigate failures and the success message after a manual refresh.

After a connection is saved, the app attempts an initial background sync. A separate daily TikTok job is configured in the repository to refresh recent data and work backward through older history in batches. Automatic scheduled runs require deployment and scheduler configuration; a local development server does not by itself guarantee that the daily job runs. Historical availability and completion depend on TikTok, permissions, failures, and the job's progress. Ask an administrator if expected older data is missing.

**Data limitations:** The API sync updates matching daily records and leaves other saved rows intact. Older imported values may therefore coexist with API values, and the database does not label the origin of each row. The API request does not populate Clicks (All); existing values can be retained from imports, while new rows default to zero. Do not interpret that zero as a verified result. TikTok access, permissions, reporting availability and supported campaign types can limit results. The successful connection and sync message do not by themselves prove that every requested breakdown is complete.

For troubleshooting, check the advertiser selected, its permissions, the date range and Sync Logs. If the message says the server could not reach TikTok, retry and provide the administrator the time and exact error; do not include tokens.

## 14. Creating and downloading reports

### Social analytics report

1. Open **Analytics > Overview** for the correct client and platform.
2. Apply the reporting dates and update the data if needed.
3. Select **Export Full Report**.
4. In **Customize PDF Report**, choose the items from **Overview**, **Performance**, and **Audience**. Instagram-specific demographics are offered for Instagram.
5. Use **Select all** or **Clear all** if helpful, then adjust individual items.
6. Select **Create Report** to open the preview. At least one available item must be selected.
7. Review the preview and select **Download PDF**.

The report selection determines the contents even though the initiating control says Export Full Report. Current follower and demographic snapshots retain their snapshot meaning in an exported historical-period report.

### Traffic acquisition report

1. Open **Traffic Acquisition** and confirm dates, traffic type, source, and medium.
2. Select **Export Report**.
3. Choose the KPI cards and charts/tables to include.
4. Select **Preview Report**.
5. Check the preview, then select **Download PDF**.

### Advertising campaign report

1. Open a Meta, Google, or TikTok campaign and apply the intended dates.
2. Select **Export Report**.
3. Use **Recommended** as a starting selection or **Clear** to build your own.
4. Choose one or more formats for each metric: **KPI**, **Chart**, and/or **Table**.
5. Choose the available breakdown tables: Meta ad sets and ads, Google ad groups, or TikTok ad groups and ads.
6. Select **Preview Report**. This is disabled when nothing is selected.
7. Review the selected metrics and tables, then select **Download PDF**.

A metric can appear in more than one selected format. Choosing metrics for the on-screen dashboard and choosing report contents are separate steps.

### Before sharing a PDF

Check the client or asset name, platform, campaign where applicable, date range, selected metrics, chart visibility, table readability, and any missing-data notes. Confirm the currency shown before sharing advertising costs. Wait for PDF generation to finish and open the downloaded file to check the result.

If a preview opens in a new tab and does not appear, check the browser's popup settings. PDF generation does not itself refresh reporting data.

## 15. Checking sync logs

1. Select the client workspace.
2. Open **Sync Logs**.
3. Find the latest entry for the relevant platform or asset.
4. Read **Status**, **Message**, **Started**, and **Finished**.

The page combines recent Meta, GA4, Google Ads, and TikTok activity, ordered newest first. It shows up to 50 recent combined entries; it is not a complete historical audit export.

| Status | What to do |
| --- | --- |
| success | Return to the reporting page and check the data and dates |
| running / unfinished | Allow the operation to complete, then reload the logs |
| failed | Read the error, check the connection, and retry after addressing it |
| disconnected | New syncing has been paused for the asset |
| revoked | Authorization was removed; fresh authorization or a token may be needed |
| reconnected | The asset was reactivated; run a sync to check current access |

Reload the page to see newer activity. If an entry remains unfinished or repeatedly fails, give the administrator its platform, asset name, dates, and error message.

## 16. Profile and password settings

### Change your display name

1. Open **Settings**.
2. In **Profile**, edit your name.
3. Select **Save Changes** and check the success message.

Your email is read-only here. An administrator can edit a user's email in **Users**.

### Change your password

1. In **Settings > Change Password**, enter **Current Password**.
2. Enter **New Password** and repeat it in **Confirm New Password**.
3. Use at least six characters, as required by the current form.
4. Select **Update Password** and check the confirmation.

The form rejects missing values, mismatched new passwords, short new passwords, or an incorrect current password. If you do not know your current password, contact an administrator.

Settings also displays Meta application information. Ask the system administrator about application configuration changes.

## 17. Managing users as an administrator

The **Users** menu is available to administrators. Regular users see an access-restricted state if they open the page directly.

### Create a user

1. Open **Users** and find **Add a new user**.
2. Enter **Full name**, email, and a temporary password.
3. Select the role:
   - **User** for access to selected client workspaces.
   - **Admin** for full management access and all workspaces.
4. For a regular user, search for and check the clients they need. Administrators do not require individual client selection.
5. Select **Create user** and check the result message.
6. Provide the application address and login details to the person through your organization's approved channel. Ask them to change the temporary password in Settings.

Creating an account does not send an invitation email from this interface. If no clients are available for assignment, create them in **All Clients** first.

### Edit access or reset a password

1. Find the user using the user-list search and pagination controls.
2. Select **Edit**.
3. Update the name, email, role, or assigned clients.
4. Enter a new password if a reset is needed. Leave it blank to retain the current password.
5. Select **Save Changes**.

Changing a user from Admin to User requires selecting the client assignments they should keep. Review those assignments before saving.

### Delete a user

Select the user's delete control and confirm the action. The application prevents deletion of your own account. User deletion has no restore control; check the intended person before confirming.

## 18. Troubleshooting

| Problem | Suggested action |
| --- | --- |
| Sign-in fails | Check the email and password. Ask an administrator to confirm the account or reset its password. |
| No client selected | Open the sidebar's workspace selector and choose a client. |
| A client is missing | Clear the workspace search. Ask an administrator to check your assignment and the client's availability. |
| Users menu is missing or access is restricted | User administration requires an Admin role. |
| Facebook or Instagram is unavailable | Check the client's Connected Assets. Reconnect through All Clients and select the required asset. |
| No charts or campaigns appear | Confirm the workspace, platform, dates, active connection, and last sync. Clear search filters. |
| Total Followers stays the same when dates change | This is expected: it is a current snapshot. Use New Followers and the daily growth chart for period activity. |
| All time is disabled or starts later than expected | The dashboard needs usable stored history. Sync a recent supported range and read the availability message. |
| Historical range has gaps | Check the coverage notes. Sync the range where supported; older platform history may be unavailable. |
| Instagram range over 30 days is incomplete | Longer ranges rely on stored daily history. Read the warning and compare with a recent completed range. |
| Demographics are missing | Meta has not supplied the required breakdown. Read the fallback message and check again after a successful sync. |
| Meta token expired or authorization required | Reconnect the relevant Meta assets and retry the sync. |
| GA4 refresh fails | Check the numeric property ID and active connection. Have the administrator verify deployment credentials and property access. |
| Google Ads account cannot be saved | Complete Connect Google Ads first and confirm Google authorized. |
| Google Ads sync or keyword metrics fail | Check Customer ID, optional Manager Account ID, authorization, and the log/error message. API configuration errors need administrator help. |
| Add Keyword is disabled | Add at least one Google search location in Keyword Settings. |
| Keyword import reports a missing column | Add a Keyword header and check the file format and worksheet. |
| Keyword import rejects a location | Add the exact location through Keyword Settings so it has a Google Geo Target ID. |
| Old keyword rows disappeared after import | Import replaces the client's list. Recover the intended entries from a prior export or original file; there is no undo control. |
| TikTok advertiser is missing | Verify that the TikTok for Business login can access the client's advertiser, then authorize again. Ask the client's Business Center administrator for help. |
| TikTok sync fails | Check the connection, advertiser and dates. Read the error and Sync Logs; give the administrator the message without sharing tokens. |
| TikTok ad-group or ad table is empty | Confirm the chosen dates contain activity and the sync completed. Compare with Ads Manager and ask the administrator to check API access and supported reporting. |
| TikTok Clicks (All) shows zero | This metric is not fetched by the current API sync. Zero is not proof that TikTok recorded no clicks. |
| Cannot select a fourth chart metric | The comparison chart allows up to three metrics. Deselect one first. |
| Cannot deselect the last chart metric | Keep at least one metric selected. |
| Report creation or preview is disabled | Select at least one report item, metric format, or available breakdown table. |
| Report preview or PDF does not open | Check new tabs, popup/download permissions, and any visible error. Retry after the page and charts finish loading. |
| A disconnected asset disappeared from reporting | Reactivate it in Connections if reporting should resume, then sync again. |

For an unresolved issue, send your administrator the page name, client, platform, asset/campaign, reporting dates, last sync time, exact message, and the steps that caused it. Remove passwords and access tokens from any screenshots or copied messages.

## 19. Metric glossary

| Term | Meaning |
| --- | --- |
| Client / workspace | The reporting context for one client and its connections |
| Asset | A connected page, account, or property |
| Sync | An operation that retrieves and saves platform reporting data |
| Backfill | Retrieval of earlier reporting data where the platform supports it |
| Total Followers | The current follower count shown by the dashboard |
| New Followers / New Follows | Daily follower additions available in the selected period |
| Engagements | Interaction activity reported by the selected platform |
| Accounts Engaged | Instagram accounts reported as having engaged |
| Reach | People or accounts reached under the platform's definition; do not assume daily reach sums are unique across an entire period |
| Impressions | Number of times content or an advertisement was shown |
| Frequency | Average impressions per reached person/account where supplied or calculated |
| Page Views | Facebook page views; distinct from reach |
| Sessions | Website visits reported by GA4 |
| Users | Users reported by GA4 and aggregated in the dashboard; compare like-for-like dates and filters |
| Engaged Sessions | Sessions GA4 classifies as engaged |
| GA4 Engagement Rate | Engaged sessions divided by sessions, multiplied by 100 |
| Avg Engagement Time | Recorded engagement duration divided by sessions in this dashboard |
| Key Events | Events configured as key events in the GA4 property |
| Source / medium | The reported origin of traffic and its acquisition method |
| Landing Page | The page on which a website session began |
| Spend | Advertising cost in the currency shown for the account/report |
| CTR | Click-through rate; check whether the metric uses all clicks, link clicks, or destination clicks |
| CPC | Cost per click for the click type named by the metric |
| CPM | Cost per 1,000 impressions |
| Conversion / conversion value | Actions and associated value reported under the ad account's tracking configuration |
| Cost per Result / Conversion | Spend relative to the result or conversion definition used by that report |
| KPI | A summary measure chosen to assess performance |

---

**Documentation basis:** This manual describes the controls and workflows present in the repository as reviewed on the preparation date. It does not certify live account connections, data completeness, or completion of browser testing. Maintainers should update the manual when labels, import behavior, or reporting calculations change and use [TESTING_CHECKLIST.md](TESTING_CHECKLIST.md) to track verification.

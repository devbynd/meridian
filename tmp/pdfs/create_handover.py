from pathlib import Path
import re
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Preformatted

root = Path.cwd()
manual = (root / 'USER_MANUAL.md').read_text(encoding='utf-8')
manual = manual[manual.index('## 1. What the system does'):]
manual = manual[:manual.index('**Documentation basis:**')]
manual = manual.replace('**Import Report** for TikTok', '**Sync TikTok Ads** in Connections')
manual = manual.replace('run the first sync or import', 'run the first sync')
manual = manual.replace('before importing data, changing connections, or exporting a report', 'before changing connections or exporting a report')
manual = manual.replace('Import TikTok reports and review campaigns', 'Review TikTok campaigns and performance')
manual = manual.replace('| TikTok Ads campaign list | Import Report | Loads data from a CSV or XLSX report |', '| TikTok Ads | Sync TikTok Ads in Connections | Pulls API data for the specified dates; scheduled updates are not yet implemented |')
manual = manual.replace('latest sync/import', 'latest sync')
manual = manual.replace('up to 50 recent combined entries', 'up to 50 recent combined entries')
manual = '\n'.join(line for line in manual.split('\n') if not line.startswith('| TikTok file is rejected') and not line.startswith('| TikTok ID has scientific') and not line.startswith('| TikTok ad-group or ad table is empty') and not line.startswith('| TikTok metrics unexpectedly show zero'))
manual = manual.replace('The page combines recent Meta, GA4, Google Ads, and TikTok activity', 'The page combines recent Meta, GA4, Google Ads, and TikTok activity')
manual += '''

## 20. Developer Handover

### Application architecture

The application is a Next.js App Router project using React and TypeScript. Route handlers in `app/api` enforce sessions and client access and talk to external services. Prisma provides the PostgreSQL data layer. Client pages under `app/dashboard` display stored analytics, advertising results and PDF previews. The client/workspace ID is the principal reporting boundary; administrators can access all clients, while other users must have a client assignment.

Main paths: `app/dashboard` for screens; `app/api` for handlers; `lib` for integrations, authentication and encryption; `prisma/schema.prisma` and `prisma/migrations` for the data model and migrations; `USER_MANUAL.md` for the user-only guide; and `TESTING_CHECKLIST.md` for existing checks. Read the installed `node_modules/next/dist/docs/` guidance before changing Next.js code, as required by the repository's AGENTS instructions.

### Local setup

1. Install a supported Node.js runtime and npm, PostgreSQL access, and the repository dependencies with `npm install` or the project's approved lockfile workflow.
2. Obtain environment values securely from the deployment owner. The repository reads `.env` and/or deployment environment variables. Do not commit credentials.
3. Set `DATABASE_URL` and, for migration development where needed, `SHADOW_DATABASE_URL`. Back up the target database and confirm the correct environment before applying migrations. Use `npx prisma generate` and the appropriate Prisma migration command for your environment.
4. Configure NextAuth, Meta, Google, GA4 and TikTok as appropriate for the deployment. External app approvals and account permissions are separate from application setup.
5. Run `npm run dev` and open `http://localhost:3000`. Production uses `npm run build` and `npm run start` under the hosting platform's process manager.
6. Verify `npx tsc --noEmit`, `npm run lint`, and an appropriate build and integration test before release. An existing seed script contains fixed administrator credentials: review and replace that approach before use in any shared environment; never run it blindly in production.

### Environment and secrets

The following names are configuration keys, not values. Availability and permissions vary by deployment. Do not put secrets in screenshots, tickets, source files or this guide.

| Area | Variables / requirements |
| --- | --- |
| Database | DATABASE_URL; SHADOW_DATABASE_URL for relevant Prisma migration workflows |
| Authentication | NEXTAUTH_URL; NEXTAUTH_SECRET |
| Meta | META_APP_ID; META_APP_SECRET; META_REDIRECT_URI; NEXT_PUBLIC_META_APP_ID; META_PAGE_ACCESS_TOKEN where the relevant legacy helper requires it |
| Google Ads | GOOGLE_ADS_CLIENT_ID; GOOGLE_ADS_CLIENT_SECRET; GOOGLE_ADS_DEVELOPER_TOKEN (currently checked by this application); GOOGLE_ADS_TOKEN_ENCRYPTION_KEY; optionally GOOGLE_ADS_REDIRECT_URI and GOOGLE_ADS_API_VERSION |
| GA4 | Google Application Default Credentials available to the server, with access to the selected GA4 property |
| TikTok Ads | TIKTOK_APP_ID; TIKTOK_APP_SECRET; TIKTOK_REDIRECT_URI; TIKTOK_TOKEN_ENCRYPTION_KEY; optional TIKTOK_ADS_API_BASE |
| Operations | CRON_SECRET for the protected daily job; optional DASHBOARD_TIME_ZONE for supported Meta date logic |

Use long, securely generated stable encryption keys. Back them up in the approved secret manager: changing a key without migration makes previously encrypted tokens unreadable. Register exact redirect URIs in each external app. Restart the process after changing local environment configuration. Google's developer tokens were sunset in September 2026, with access levels moving to Google Cloud projects, but the current application still checks the token environment variable. Plan and test a code update before removing it. The current TikTok base defaults to Business API v1.3; any API-version change needs compatibility testing.

### TikTok integration internals

The OAuth routes under `app/api/tiktok-ads/oauth` start authorization, verify state and the current user, exchange the authorization code, list authorized advertisers, and save the selected advertiser for the current client. `lib/tiktok-ads.ts` encrypts stored tokens with AES-256-GCM and sends API calls. `TikTokAdsAccount` is tied to a client; the active account is used for reporting.

The sync route fetches campaign, ad-group and ad metadata and integrated daily reports for the requested range, then upserts results in one database transaction. TikTok connection starts an initial background sync. The TikTok-specific auto-sync job refreshes recent data and processes older history in batches; it does not eliminate stale unmatched rows or guarantee all TikTok history is available. The dashboard's All time filter displays the bounds of saved campaign history only. There is no per-row import provenance; do not assume every field is API-origin. The old import API route remains in the repository even though its UI was removed.

TikTok's reporting API can change or limit metrics, campaign types, available history and permissions. In particular `clicks_all` is not requested by the current sync. Reporting reaches and video averages require careful aggregation; verify against TikTok for representative data. Do not infer missing values are zero. Never delete the TikTokAdsAccount row merely to clear metrics because that can remove connection records and related data.

### Scheduling and operations

`app/api/jobs/daily-sync` is protected with CRON_SECRET and loops over Meta Facebook, Instagram and ads assets; it does not run TikTok, Google Ads or GA4 syncs. TikTok has a separate `/api/tiktok-ads/auto-sync` job configured in `vercel.json`. The deployment must have the correct CRON_SECRET and a working scheduler; local development alone does not prove scheduled runs are active. A legacy `lib/cron.ts` helper is not evidence of an active production scheduler. Its current fixed page configuration must be reviewed before use.

Monitor application errors and Sync Logs; note that dashboard logs are a limited recent view. Keep a tested PostgreSQL backup and restore plan, control access to credentials and database snapshots, and document the deployment URL, owner, scheduler, timezone and on-call contact outside this guide. Test recovery and credential rotation. Protect job secrets from URL logs and review current job authentication before production use.

### Release and acceptance checklist

1. Validate login, client assignment and access denial across separate clients.
2. Connect each external account using approved permissions and the correct environment callback; check disconnect and reconnect behavior.
3. For TikTok, sync a known active date range, compare campaign, ad-group and ad counts and representative metrics with Ads Manager, and verify empty ranges and API errors do not destroy existing history.
4. Verify date filters, All time, report previews, PDF downloads, currency, timezones, partial coverage and missing metrics.
5. Test network failure, expired authorization, pagination, large accounts and supported date windows. Confirm that retrying sync is idempotent and that old imported rows are handled according to a documented cleanup decision.
6. Verify database backup/restore, migration rollback strategy, deployment secrets and scheduled-job configuration. Document outstanding bugs and obtain acceptance from the account owner.

### Known handover gaps

- TikTok's background backfill and scheduled refresh require successful deployment, scheduler configuration and live verification. Older history is processed in batches and may be incomplete.
- The import UI is removed but imported and API rows can coexist; source-level provenance is unavailable, and import-only metric values may remain.
- A live TikTok fetch failure occurred during testing; connectivity and all reporting levels need end-to-end verification in the deployment environment.
- No production URL, hosting provider, backup schedule, ownership contacts or deployment-specific credentials were provided for this handover. The administrator must document these separately.
- Treat this guide as a repository-based handover snapshot, not certification that every screen or account has been tested live. Update it when functionality changes.

### External references

TikTok API for Business authorization: https://business-api.tiktok.com/gateway/docs/index?doc_id=1738373141733378
TikTok reporting API and permissions: https://business-api.tiktok.com/portal/docs/api-reference/v2.0
TikTok authorization troubleshooting: https://business-api.tiktok.com/gateway/docs/index?doc_id=1766037914914818
Prisma documentation: https://www.prisma.io/docs
Google Analytics Data API: https://developers.google.com/analytics/devguides/reporting/data/v1

Prepared 12 November 2026 from the project repository and public TikTok documentation. Deployment-specific account settings and live data have not been independently certified.
'''

out = root / 'output/pdf/MERIDIAN_Analytics_Handover_Guide.pdf'
out.parent.mkdir(parents=True, exist_ok=True)
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='CoverTitle2', parent=styles['Title'], fontName='Helvetica-Bold', fontSize=26, leading=31, textColor=colors.HexColor('#172125'), spaceAfter=16))
styles.add(ParagraphStyle(name='CoverText2', parent=styles['BodyText'], fontSize=11, leading=17, textColor=colors.HexColor('#44535a'), spaceAfter=12))
styles.add(ParagraphStyle(name='HeadOne2', parent=styles['Heading1'], fontSize=16, leading=20, textColor=colors.HexColor('#172125'), spaceBefore=12, spaceAfter=8, keepWithNext=True))
styles.add(ParagraphStyle(name='HeadTwo2', parent=styles['Heading2'], fontSize=11, leading=15, textColor=colors.HexColor('#bc284b'), spaceBefore=9, spaceAfter=4, keepWithNext=True))
styles.add(ParagraphStyle(name='Body2', parent=styles['BodyText'], fontSize=9, leading=13, spaceAfter=6, splitLongWords=True))
styles.add(ParagraphStyle(name='Bullet2', parent=styles['BodyText'], fontSize=9, leading=13, leftIndent=14, firstLineIndent=-10, spaceAfter=3, splitLongWords=True))
styles.add(ParagraphStyle(name='Cell2', parent=styles['BodyText'], fontSize=8, leading=11, spaceAfter=0, splitLongWords=True))

def rich(text):
    text = escape(text)
    text = re.sub(r'\[([^\]]+)\]\([^\)]+\)', r'\1', text)
    text = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', text)
    text = re.sub(r'`([^`]+)`', r'<font name="Courier">\1</font>', text)
    return text

story = [Spacer(1, 35*mm), Paragraph('MERIDIAN<br/>Analytics Platform', styles['CoverTitle2']), Paragraph('User and Developer Handover Guide', styles['CoverText2']), Spacer(1, 8*mm), Paragraph('Workflows, integrations, administration, deployment and known limitations', styles['CoverText2']), Spacer(1, 55*mm), Paragraph('Handover snapshot | 12 November 2026', styles['CoverText2']), Paragraph('Prepared from the project repository. Keep credentials and deployment-specific access details in your approved secret manager.', styles['Body2']), PageBreak()]
story.append(Paragraph('Contents', styles['HeadOne2']))
for entry in ['1. What the system does', '2. Signing in and out', '3. Quick start', '4. Navigation and client workspaces', '5. Dates, data freshness, and missing data', '6. Managing clients', '7. Connecting accounts and properties', '8. Facebook and Instagram analytics', '9. Website traffic acquisition', '10. Meta Ads', '11. Google Ads campaigns', '12. Google keyword list', '13. TikTok Ads', '14. Creating and downloading reports', '15. Checking sync logs', '16. Profile and password settings', '17. Managing users as an administrator', '18. Troubleshooting', '19. Metric glossary', '20. Developer handover']:
    story.append(Paragraph(escape(entry), styles['Body2']))
story.append(PageBreak())
lines = manual.splitlines()
i = 0
while i < len(lines):
    line = lines[i].strip()
    if not line or line == '---':
        i += 1; continue
    if line.startswith('## '):
        story.append(Paragraph(rich(line[3:]), styles['HeadOne2'])); i += 1; continue
    if line.startswith('### '):
        story.append(Paragraph(rich(line[4:]), styles['HeadTwo2'])); i += 1; continue
    if line.startswith('|'):
        rows = []
        while i < len(lines) and lines[i].strip().startswith('|'):
            cells = [x.strip() for x in lines[i].strip().strip('|').split('|')]
            if not all(re.fullmatch(r'[-: ]+', x or ' ') for x in cells):
                rows.append([Paragraph(rich(x), styles['Cell2']) for x in cells])
            i += 1
        if rows:
            width = 174*mm
            n = max(len(row) for row in rows)
            for row in rows: row.extend(['']*(n-len(row)))
            widths = [width*0.34, width*0.66] if n == 2 else [width/n]*n
            table = Table(rows, colWidths=widths, repeatRows=1, hAlign='LEFT')
            table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e8eff0')),('VALIGN',(0,0),(-1,-1),'TOP'),('LINEBELOW',(0,0),(-1,0),0.6,colors.HexColor('#bdcdd0')),('LINEBELOW',(0,1),(-1,-1),0.25,colors.HexColor('#d9e2e3')),('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),('TOPPADDING',(0,0),(-1,-1),4),('BOTTOMPADDING',(0,0),(-1,-1),4)]))
            story.extend([table, Spacer(1, 5)])
        continue
    if line.startswith('- ') or re.match(r'^\d+\. ', line):
        story.append(Paragraph(rich(line), styles['Bullet2'])); i += 1; continue
    parts = [line]; i += 1
    while i < len(lines) and lines[i].strip() and not re.match(r'^(#{2,3} |\||- |\d+\. )', lines[i].strip()):
        if lines[i].strip() == '---': i += 1; break
        parts.append(lines[i].strip()); i += 1
    story.append(Paragraph(rich(' '.join(parts)), styles['Body2']))

def footer(canvas, doc):
    canvas.setStrokeColor(colors.HexColor('#d6e1e2')); canvas.line(18*mm, 15*mm, 192*mm, 15*mm)
    canvas.setFont('Helvetica', 8); canvas.setFillColor(colors.HexColor('#637479'))
    canvas.drawString(18*mm, 10*mm, 'MERIDIAN  |  User and Developer Handover')
    canvas.drawRightString(192*mm, 10*mm, str(doc.page))

doc = SimpleDocTemplate(str(out), pagesize=(210*mm,297*mm), leftMargin=18*mm, rightMargin=18*mm, topMargin=18*mm, bottomMargin=21*mm, title='MERIDIAN Analytics User and Developer Handover')
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(out)

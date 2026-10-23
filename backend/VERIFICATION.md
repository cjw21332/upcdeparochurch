# Verification — 2026-10-23

Implemented password toggle motion removal, server admin authentication, attendee
filter correction and legacy value support, date/information filtering before
pagination, duplicate request removal, parallel records/statistics loads, pooled
MongoDB access without a pre-query ping, shared rate limiting and private caching,
selected-ID batch deletion, security headers, CDN asset caching and Gunicorn setup.

Passed:

- `python -m unittest discover -s backend`: 21 HTTP/query/cache tests. Covers all admin
  routes requiring authentication, incorrect/expired/tampered credentials, login
  and form rate limits, cache hits/invalidation, request validation, selected-ID
  deletion, CORS preflight, error redaction, production configuration checks,
  attendee aliases, literal search, sorting/filtering before pagination, and MongoDB
  cache expiry/namespace semantics. Production supports the app's existing MongoDB
  for shared limits and cache when no dedicated Redis instance is configured.
- `node --experimental-strip-types --test tests/*.test.mjs`: API session/filter
  serialization tests and existing PDF/Excel export regressions.
- `npm run build`: successful; existing large export-library chunk warning remains.
- `python -m pip_audit -r backend/requirements.txt --progress-spinner off`: no
  known vulnerabilities in the resolved backend requirements at check time.
- Browser at `/admin`: toggle changes its accessible label between Show/Hide
  password; computed animation is `none`, transition duration `0s`.
- Independent code review: bulk deletion/rate-limit interaction found and fixed;
  no material findings in the recheck.

Existing checks still failing:

- TypeScript: 9 errors in App (unused React), AddFormModal/ContactForm (department
  string versus union and interest keys), EditFormModal (same plus legacy department
  assignment), and AdminSuccessModal (unused count).
- ESLint: 5 errors: lexical declarations inside switch cases in AddFormModal,
  ContactForm and EditFormModal; unused count in AdminSuccessModal; existing explicit
  `any` API response type in services/api.ts.
- Production npm audit: 4 moderate findings in react-router/react-router-dom and
  uuid/ExcelJS. Full npm audit additionally reports high dev/build findings through
  Tailwind's dependency tree. Compatible dependency fixes were applied; forced
  breaking upgrades were not applied. The router SSR finding and UUID custom-buffer
  finding concern features this application does not directly use; they still need
  dependency-level remediation rather than a claim of a clean frontend audit.

Not run: production deployment, live Redis integration, hosted MongoDB benchmarks,
live index creation, CDN/ingress validation, multi-instance load or failover tests.
The database tests mock IO; they do not prove live query plans or latency.
Gunicorn targets Linux hosting and was not executed on this Windows workstation.

Before deployment, complete [SECURITY_DEPLOYMENT.md](SECURITY_DEPLOYMENT.md).

## Admin local snapshot follow-up — 2026-10-23

The dashboard now downloads all active attendee pages before replacing its local
copy. Search, four sort orders, status/department/date/information filters,
pagination, export and edit/delete selection use that complete copy. Global
statistics come from the same records. Filter changes no longer call the API.

The browser localStorage copy is restored only after server authentication. It
refreshes every minute while the dashboard is visible, and immediately after
successful admin mutations. Sign-out and the one-hour session expiry clear it;
failed refreshes retain the previous copy for at most five minutes, then clear
the table and record dialogs. Incomplete/duplicate downloads are rejected.

This intentionally stores personal details on the admin device: use a trusted
browser profile and sign out. Passwords and bearer tokens are never persisted.
Expiry is enforced when the app runs; a closed browser cannot execute cleanup
until the next visit. Browser quota/disabled storage falls back to memory with a
visible notice. This is a convenience cache, not a database backup.

Passed: all 10 JavaScript tests (including five new snapshot/filter/storage tests),
21 backend tests, production build, and a browser check with 2,005 synthetic
records fetched across three pages. Search found a record from the last page;
combined attendee/department filters and sorting worked. After stopping the test
API, searching and sorting continued locally. No live attendee data was changed.
Independent review found expiry leaving record dialogs open; fixed by clearing
those dialogs and their retained data. Existing nine TypeScript errors and the
existing services/api.ts explicit-any lint error remain outside this change.

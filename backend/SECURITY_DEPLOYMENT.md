# Deployment requirements

Deploy the frontend and backend together: the frontend now signs in through
`POST /api/auth/login`; the former browser password no longer grants access.
Do not restore a password in Vite environment variables or source code.

## Required server secrets

- `APP_ENV=production` (set in the Render blueprint).
- `SECRET_KEY`: a random secret of at least 32 characters, shared by every worker
  and replica. Generate with `python -c "import secrets; print(secrets.token_hex(32))"`.
- `ADMIN_PASSWORD_HASH`: generate interactively with
  `python -c "from getpass import getpass; from werkzeug.security import generate_password_hash; print(generate_password_hash(getpass('New admin password: ')))"`.
  Use a new strong password; the old password was public in the JavaScript bundle.
- `REDIS_URL` is optional: a private Redis URL shared by all API replicas overrides
  MongoDB for limits/cache. Without it, production uses separate MongoDB collections
  `api_response_cache`, `api_rate_limits` and `api_rate_windows`. No extra paid service
  is required. Production refuses to start without shared storage and authentication
  secrets. Use TLS and private access if configuring Redis.
- `MONGODB_URI`: a TLS MongoDB connection in the same region as the API.
- `CORS_ORIGINS`: exact frontend origins, comma separated.
- `TRUSTED_PROXY_HOPS=3` matches this service's verified client/Cloudflare/Render
  forwarding chain. Spoofed prefixes must not change the client's rate budget.
  Verify the forwarding chain
  before deployment; use `0` when running directly. An incorrect proxy count can
  allow spoofing of IP-based request limits.

All API responses, including authentication and errors, use `no-store, private`.
Bearer tokens expire after one hour and are held only in browser memory; reloading
requires signing in again. Sign out clears the browser token. Rotating the server
secret or password hash invalidates all issued tokens across the deployment.
An already copied token remains valid until expiry unless those secrets rotate.

## Database access and indexes

MongoDB has no PostgreSQL-style `ENABLE ROW LEVEL SECURITY`. This application has
one admin role: public users can only insert through the validated submission
endpoint; signed-in admins can read and modify active submissions. Deleted records
are excluded from listing, individual reads and updates. There is no public
MongoDB connection or public read endpoint. Per-user ownership policies would need
individual accounts and an ownership field; neither exists in this application.

Give the runtime MongoDB user only `find`, `insert`, and `update` permissions on the
configured submissions collection using a custom database role. Do not use an Atlas
administrator credential. Restrict the Atlas IP access list to the hosting egress
addresses/private networking. Keep backups and retention rules for personal data.
For MongoDB-backed shared state, allow find/insert/update and index creation on the
three API state collections. Their TTL indexes automatically remove expired cache
entries and rate counters; attendee records are stored separately. Index creation
is idempotent when workers start. These collections must not be public or shared
with unrelated applications.

Run `python create_indexes.py` from `backend/` once using a separate maintenance
credential with index permissions. It creates status/attendee/department indexes
without modifying records. The existing computed date/name sorts are preserved for
legacy records; they still need aggregation work on a cold cache. Measure using
MongoDB explain/profiling before adding a data migration or further indexes.

## Caching, CDN and scaling

- Shared MongoDB (or optional Redis) stores successful list/statistics responses for 15 seconds. Successful
  inserts/updates/deletes rotate a shared cache namespace. Authentication runs
  before cache access. If invalidation fails, stale reads expire within 15 seconds.
- Login: 5 attempts/minute and 30/hour per client IP. Public form: 10/minute and
  100/hour. Other routes: 120/minute and 3000/hour per IP. `429` includes
  `Retry-After`. Shared-storage outages fail requests closed instead of disabling limits.
  Shared church networks share IP budgets; tune these values based on actual use.
  Bulk deletion accepts explicit batches of up to 1000 selected IDs per request;
  omitting IDs cannot delete the whole collection.
- Netlify's CDN caches fingerprinted `/assets/*` for one year; HTML revalidates.
  API data and passwords must never be cached by a CDN. If the API hostname changes,
  update both `VITE_API_BASE_URL` and `connect-src` in `netlify.toml`.
- Render and the Procfile now run Gunicorn with two workers and four threads each.
  Do not use `--preload`: MongoDB clients must be created after worker forks.
  Each worker has a bounded connection pool and short database timeouts.
- On a Render plan supporting multiple instances, scale the web service through
  Render's managed load balancer, keeping all instances in one region and using the
  same storage, password hash and signing secret. No sticky sessions are
  needed. Select instance count/autoscaling and memory limits in Render after load
  testing. This repository does not provision paid capacity or change a live plan.
  A sleeping/free API instance can still incur cold-start delays.

Only `app:app` is the deployed API. `routes.py`, `models.py`, `database.py` and
`config.py` are unused legacy code and must not be registered as a second API.

## Local checks

`python -m unittest discover -s backend` runs HTTP security, limit, cache and query
regressions with database IO mocked. It does not benchmark the hosted database or
verify live storage, ingress forwarding, CDN headers or scaling behavior.

References: [Flask-Limiter shared storage](https://flask-limiter.readthedocs.io/en/stable/configuration.html),
[Flask proxy trust](https://flask.palletsprojects.com/en/stable/deploying/proxy_fix/),
[MongoDB access control](https://www.mongodb.com/docs/manual/core/authorization/).

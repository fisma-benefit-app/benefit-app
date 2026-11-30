# Scalingo Maintenance Guide

How to deploy, check and look after the Scalingo testing environment once it exists. How it was first set up is recorded in the [archived Scalingo setup guide](../archive/scalingo_deployment_2026-11-30.md).

Written on 2026-11-14. Checked against Scalingo CLI 1.51.1. This guide's commands are written with `Windows OS` in mind.

## Quick reference

| Thing | Value |
|---|---|
| App | `benefit-testing` |
| Region | `osc-fr1` |
| Dashboard | https://dashboard.scalingo.com/apps/osc-fr1/benefit-testing |
| Backend | https://benefit-testing.osc-fr1.scalingo.io |
| Health check | https://benefit-testing.osc-fr1.scalingo.io/actuator/health |
| Frontend | https://fisma-benefit-app-testing.github.io/scalingo/ |
| Frontend version | https://fisma-benefit-app-testing.github.io/scalingo/version.json |
| Database | PostgreSQL add-on, plan `postgresql-starter-512` |


## Deploying the backend

[Deploy Scalingo testing](../../.github/workflows/deploy-scalingo-testing.yml) publishes the frontend on pushes to `main`. Scalingo auto-deploys the backend from `main` when its checks pass. After confirming the backend revision, run the workflow manually on `main` to run Playwright.

### Before deploying

1. **See what is running now:**

   ```powershell
   scalingo --app benefit-testing --region osc-fr1 deployments
   ```

   The newest row's `GIT REF` is the commit the backend runs.

2. **Check for new migrations** since that commit. Replace `<deployed-ref>` with the `GIT REF` from step 1:

Run on your repository root:

   ```powershell
   git fetch origin
   git diff --name-only <deployed-ref> origin/main -- backend/src/main/resources/migrations/
   ```

   No output means no new migrations. Otherwise, see [Database migrations](#database-migrations).

3. **Back up the database** before any deployment. See [Backups](#backups).

### Deploy

**Dashboard:** app → **Deploy** tab → **Manual deploy** → branch `main` → **Trigger deployment**.

A build takes about 1–3 minutes. If the build fails, the old version keeps running.

### After deploying

1. Check that `ps` shows `web-1` as `running` with a fresh `CREATED AT` time (see [Is it healthy?](#is-it-healthy)).
2. Open the [health check URL](https://benefit-testing.osc-fr1.scalingo.io/actuator/health). It should say `{"status":"UP"}`.
3. Log in on the frontend and test features (e.g opening a project, saving something, downloading pdf's...)

## Is it healthy?

```powershell
scalingo --app benefit-testing --region osc-fr1 apps-info
scalingo --app benefit-testing --region osc-fr1 ps
```

- `apps-info` → `Status` should be `running`.
- `ps` → `web-1` should be `running`. `CREATED AT` tells you when the container last (re)started.

Then open the [health check URL](https://benefit-testing.osc-fr1.scalingo.io/actuator/health).

### Logs

```powershell
scalingo --app benefit-testing --region osc-fr1 logs --follow
```

Without `--follow`, it prints the latest lines and stops. Add `--lines 500` to see further back. The dashboard's **Logs** tab shows the same.

On startup, the log ends with `Started BackendApplication`. If the app crashes, the reason is usually a few lines above `APPLICATION FAILED TO START`.

### Restart

```powershell
scalingo --app benefit-testing --region osc-fr1 restart
```

This may print nothing for a while. That's normal. Check with `ps` that `CREATED AT` changed, or use the dashboard's **Restart** button.

## Environment variables

Set them in the dashboard: app → **Environment** tab. Don't put quotes around the values.

| Name | Value |
|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<host>:<port>/<database>?sslmode=prefer`, built from the [connection details](#connection-details) |
| `SPRING_DATASOURCE_USERNAME` | the database username |
| `SPRING_DATASOURCE_PASSWORD` | the database password |
| `JWT_PRIVATE_KEY` | this environment's own key, never another environment's. Generate one in Git Bash with `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048` |
| `PROJECT_DIR` | `backend` |
| `CORS_ALLOWED_ORIGINS` | `https://fisma-benefit-app-testing.github.io` for testing. Comma-separated `scheme://host[:port]`, no path |
| `API_DEBUG` | `always`. Testing only |
| `API_DEBUG_LEVEL` | `debug`. Testing only |

- A change takes effect only after a **restart** or deploy.
- `JWT_PRIVATE_KEY` spans several lines. Set it in the dashboard, not with `env-set`. Paste the whole block, from `-----BEGIN PRIVATE KEY-----` to `-----END PRIVATE KEY-----`. If login fails or the backend complains about the key at startup, check this value first.
- `SCALINGO_POSTGRESQL_URL` and `DATABASE_URL` belong to the database add-on. Don't edit or delete them.

### Connection details

The database's connection details are in the app's `SCALINGO_POSTGRESQL_URL` variable (app → **Environment** tab), in the form `postgres://<username>:<password>@<host>:<port>/<database>?sslmode=prefer`. The database's own dashboard masks the password as `<password>`; the app's Environment tab shows the real one.

If you reset the database password (app → **Resources** → PostgreSQL add-on → **Users**), `SCALINGO_POSTGRESQL_URL` and `DATABASE_URL` update automatically, but `SPRING_DATASOURCE_PASSWORD` doesn't: update it by hand and restart. The same goes for `SPRING_DATASOURCE_URL` if the host or port changes.

## Database

### Open a console

```powershell
scalingo --app benefit-testing --region osc-fr1 pgsql-console
```

Useful commands inside: `\d` lists tables, `\d app_users` shows one table's columns, `\q` quits.

### Database migrations

Migrations are **manual**. Nothing runs them on deploy. They live in [backend/src/main/resources/migrations/](../../backend/src/main/resources/migrations/), named by date. When a PR adds one, it must be run on the Scalingo database too, or the new backend may fail. For example, a missing migration makes every login fail with `503` and "Login is temporarily unavailable", and the backend logs the database error at `ERROR`.

1. Take a backup (see [Backups](#backups)).
2. Read the migration file, so you know what it changes.
3. Open the console and paste the file's SQL, oldest file first.
4. Check the result, e.g. with `\d <table>`.

To check whether a migration has already been run, look for what it creates and see if such changes have already been made to the database.

Don't run a migration twice. Don't run `schema-dev.sql` on a database that has data: its first line drops every table.

**Order:** if the new code needs the migration (for example, a new column), run it right before deploying. If the migration removes something the old code still uses, deploy first.

### Backups

```powershell
# List backups
scalingo --app benefit-testing --region osc-fr1 --addon postgresql backups

# Make one now
scalingo --app benefit-testing --region osc-fr1 --addon postgresql backups-create

# Download the newest one to your Downloads folder
scalingo --app benefit-testing --region osc-fr1 --addon postgresql backups-download --output $HOME\Downloads\scalingo-backup.tar.gz
```

Backups contain user data. Don't commit them or leave them lying around; delete the download when you're done.

To restore, see [Scalingo's PostgreSQL backup documentation](https://doc.scalingo.com/databases/postgresql/backing-up).

## Updating the Scalingo CLI

When the CLI says `Your Scalingo client (...) is out-of-date`, update it. `scalingo update` doesn't work on Windows; it only says to reinstall.

1. Download the Windows zip from the [CLI page](https://cli.scalingo.com) (or from the [GitHub releases](https://github.com/Scalingo/cli/releases): `scalingo_<version>_windows_amd64.zip`).

2. Unzip it and replace the `scalingo.exe` (e.g in `C:\Scalingo_CLI\scalingo.exe`).
3. Check with `scalingo --version`.

If Windows says *"An Application Control policy has blocked this file"*, Smart App Control blocked the new exe, which might happen with new releases that Windows doesn't trust yet. If this happens to you, put the old version exe back to keep working (if it was removed, redownload it). The old version still works; the out-of-date message is only a warning.

## Logging in to the CLI

If the CLI says you're not logged in, or the API token stops working, log in again.

An account created with an email and password can use:

```powershell
scalingo login
```

An account created with "Sign in with GitHub" has no Scalingo password and needs an API token:

1. Log in to the [dashboard](https://dashboard.scalingo.com), open your account settings (top right) → **API tokens** → create a new token. Copy it right away; it's shown only once.
2. Log in:

   ```powershell
   scalingo login --api-token <your-api-token>
   ```

The token gives full access to your account. Treat it like a password, and revoke it under **API tokens** if it ever leaks.

## Access

```powershell
scalingo --app benefit-testing --region osc-fr1 collaborators
scalingo --app benefit-testing --region osc-fr1 collaborators-add <email>
scalingo --app benefit-testing --region osc-fr1 collaborators-remove <email>
```

When someone leaves the team, remove them here and have them revoke their API tokens. When the team changes, also update the testing GitHub organization, as described in the [deployment guide](./hosted_deployment.md#testing-github-pages-site).

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Login says *Login is temporarily unavailable* (`503`) | A migration hasn't been run, or the database is unreachable | Check the logs for the `ERROR` entry. Run the missing migrations |
| Login fails with `401 UNAUTHORIZED` for a known-good account | Wrong credentials, or the account was deleted | Check the username and password. Check the user exists in `app_users` |
| Frontend says *Cannot reach server* | The backend is down, or CORS blocks the frontend | Check the health URL and `ps`. Check that `CORS_ALLOWED_ORIGINS` is the frontend URL.
| Testing is behind `main` | The deployment failed or is still running | Check the Deploy Scalingo testing workflow and compare `deployments` with `main` |
| `restart` prints nothing | Normal; it's waiting on the platform | Check `ps` or the dashboard |

## Routine checks

Before a sprint review, or about once every month:

- [ ] The backend runs the latest `main` (`deployments`), and every migration has been run.
- [ ] A recent backup exists (`backups`).
- [ ] The health URL says `UP`, and login works.
- [ ] The CLI is up to date.
- [ ] Collaborators are only current team members.
- [ ] The app's stack is current: `apps-info` shows it, and the dashboard warns when it is being retired.

## See also

- [Archived Scalingo setup guide](../archive/scalingo_deployment_2026-11-30.md): how the environment was first set up
- [Deployment guide](./hosted_deployment.md#scalingo-testing-environment): how the Scalingo frontend is built and published
- [Database guide](./database.md): profiles, seeding and migrations
- [Scalingo documentation](https://doc.scalingo.com)

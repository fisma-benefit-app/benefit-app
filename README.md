[![Contributors][contributors-shield]][contributors-url]
[![Last commit][commit-shield]][commit-url]
[![Issues][issues-shield]][issues-url]
[![MIT License][license-shield]][license-url]

<div align="center">
  <a href="https://www.fisma.fi/">
    <img src="https://www.fisma.fi/images/cropped-Fisma_logo.png" alt="FiSMA shield" width="200">
  </a>
  <a href="https://www.haaga-helia.fi/en">
    <img src="https://www.haaga-helia.fi/themes/custom/hh/logo.png" alt="Haaga-Helia shield" width="200">
  </a>
</div>

# Benefit

Benefit is a function point analysis tool for the **FiSMA 1.1 method**. Use it to record functional requirements, calculate functional size, manage calculation versions, share projects, and export PDF and CSV reports.

Developed in collaboration with [FiSMA ry](https://www.fisma.fi/) and [Haaga-Helia University of Applied Sciences](https://www.haaga-helia.fi/en).

## Production

Something wrong in production? Everything you need to start is here. For further help, the [incident response guide](documents/guides/incident_response.md) walks through the rest: checking health and logs, choosing a recovery action, and confirming the service works again.

| What | Where |
| --- | --- |
| The app | [https://fisma-benefit-app.github.io/benefit-app/](https://fisma-benefit-app.github.io/benefit-app/) |
| Scalingo dashboard (backend) | [https://dashboard.scalingo.com/apps/osc-fr1/benefit](https://dashboard.scalingo.com/apps/osc-fr1/benefit), or `scalingo --app benefit --region osc-fr1 dashboard` |
| Backend logs | [https://dashboard.scalingo.com/apps/osc-fr1/benefit/logs](https://dashboard.scalingo.com/apps/osc-fr1/benefit/logs), or `scalingo --app benefit --region osc-fr1 logs --follow` |
| Backend health | [https://benefit.osc-fr1.scalingo.io/actuator/health](https://benefit.osc-fr1.scalingo.io/actuator/health) should show `{"status":"UP"}` |
| Frontend version | [https://fisma-benefit-app.github.io/benefit-app/version.json](https://fisma-benefit-app.github.io/benefit-app/version.json) shows the commit the live frontend was built from |

The frontend is hosted on GitHub Pages and the backend and database on Scalingo. The CLI commands need the [Scalingo CLI](https://doc.scalingo.com/tools/cli/start), logged in with access to the `benefit` app.

### Caches in production

Production has no application cache to flush. The backend doesn't use one, so restarting or flushing won't fix wrong data or calculations.

- **The page looks old or broken after a release:** do a hard reload in the browser (Ctrl+Shift+R, or Cmd+Shift+R on a Mac). If that doesn't work, try to use another browser.
- **A backend deploy fails with errors about cached build files:** reset Scalingo's deploy cache, then deploy again. **This is rarely the cause.**

  ```bash
  scalingo --app benefit --region osc-fr1 deployment-delete-cache
  ```

### Deploy a new version to production

The backend and frontend are deployed separately, both by hand. **Deploying the backend does not update the frontend.** You have to publish the frontend yourself afterwards.

1. **Back up the database:** `scalingo --app benefit --region osc-fr1 --addon postgresql backups-create`, or in the [dashboard](https://dashboard.scalingo.com/apps/osc-fr1/benefit/db/postgresql) open the database add-on, go to **Backups → Logical backups** and click **Trigger manual backup**. 
2. **Run database migrations**, if the release includes any. See the [database guide](documents/guides/database.md).
3. **Add new environment variables**, if the release includes any (fairly rare). Add them in the dashboard under **Environment**, or with `scalingo --app benefit --region osc-fr1 env-set NAME=value`. The [maintenance guide](documents/guides/scalingo_maintenance.md#environment-variables) lists the current ones.
4. **Deploy the backend:** open the [Scalingo dashboard](https://dashboard.scalingo.com/apps/osc-fr1/benefit), open the **Deploy** tab, go to **Manual deploy**, choose the `main` branch and click **Trigger deployment**. From the CLI: `scalingo --app benefit --region osc-fr1 integration-link-manual-deploy main`.
5. **Wait for the backend:** the deploy must succeed and [backend health](https://benefit.osc-fr1.scalingo.io/actuator/health) must show `UP`. Copy the deploy's full commit SHA from the `GIT REF` column of `scalingo --app benefit --region osc-fr1 deployments`.
6. **Publish the frontend:** open [Publish production frontend](https://github.com/fisma-benefit-app/benefit-app/actions/workflows/run-deployments.yml), click **Run workflow**, keep `main` selected, paste the SHA into `backend_sha` and run it.
7. **Check the result:** when the workflow finishes, check that [version.json](https://fisma-benefit-app.github.io/benefit-app/version.json) shows the same SHA, then log in to the [app](https://fisma-benefit-app.github.io/benefit-app/) and open a project.

The [deployment guide](documents/guides/hosted_deployment.md#production-deployments) has the details and what to do if a step fails.

## Services and environments

| Service | Open |
| --- | --- |
| Production | [fisma-benefit-app.github.io/benefit-app](https://fisma-benefit-app.github.io/benefit-app/#/login) |
| Scalingo testing | [fisma-benefit-app-testing.github.io/scalingo](https://fisma-benefit-app-testing.github.io/scalingo/#/login) |
| Local frontend | [localhost:5173/benefit-app/login](http://localhost:5173/benefit-app/login) |
| Local backend health | [localhost:8080/actuator/health](http://localhost:8080/actuator/health) |

## Quick reference

Run Docker commands from the repository root. Hosted log commands require the relevant CLI and account access.

| I need to… | Where to look or what to run |
| --- | --- |
| Read local backend logs | `docker compose logs -f backend` |
| Read local frontend logs | `docker compose logs -f frontend`; browser errors appear in DevTools → Console |
| Read production backend logs | See [Production](#production) above |
| Read Scalingo testing backend logs | `scalingo --app benefit-testing --region osc-fr1 logs --follow` |
| Check hosted health, status, and recent changes | [Environment checks](documents/guides/incident_response.md#identify-and-check-the-environment) |
| Find build, test, or deployment logs | [GitHub Actions](https://github.com/fisma-benefit-app/benefit-app/actions) |
| Refresh frontend caches | Production: [Caches in production](#caches-in-production). Local: [Caches](#caches) below |
| Deploy production | [Deploy a new version](#deploy-a-new-version-to-production) above |
| Deploy testing or check what is running | [Deployment and operations](documents/guides/hosted_deployment.md) |
| Investigate a database problem | [Database guide](documents/guides/database.md); take a backup before changing a hosted database |
| Report a bug or find known work | [GitHub issues](https://github.com/fisma-benefit-app/benefit-app/issues) |

### Caches

These are for local development. For production, see [Caches in production](#caches-in-production).

For a stale page, first try a hard reload in the browser. To clear Vite's dependency cache in the Docker development stack, then restart the frontend:

```bash
docker compose exec frontend rm -rf node_modules/.vite
docker compose restart frontend
```

For a frontend running outside Docker, stop its dev server and run `npm run dev -- --force` from `frontend/`.

For local build or cache problems, see the [development guide](documents/guides/local_development.md). For hosted build failures, see the [Scalingo deployment cache](documents/guides/incident_response.md#scalingo-deployment-cache).

## Find what you need

| I want to… | Start here |
| --- | --- |
| Understand what FiSMA 1.1 measures and what to count | [FiSMA 1.1 Method Overview](documents/guides/using_benefit.md#fisma-11-method-overview) |
| Perform an analysis, manage versions, or export a report | [Using Benefit](documents/guides/using_benefit.md) |
| Run the app locally and make a first change | [Development guide](documents/guides/local_development.md) |
| Understand the architecture and find the relevant code | [Architecture](documents/references/architecture.md) |
| Submit a fix or improvement | [Contributing](documents/guides/contributing.md) |
| Make API requests or debug an integration | [API reference](documents/references/api.md) |
| Understand or verify the calculation rules | [Calculation reference](documents/references/centralized_calculations.md) |
| Deploy, maintain, or take over the service | [Deployment and operations](documents/guides/hosted_deployment.md) |

The [documentation index](documents/README.md) links to the detailed guides, technical references, and historical archive.

<a id="setting-up-development-environment"></a>

## Run locally

You need **Git** and **Docker with Docker Compose**. Start Docker before running these commands:

```bash
git clone https://github.com/fisma-benefit-app/benefit-app.git
cd benefit-app

cp .env.example .env
cp frontend/.env.example frontend/.env

docker compose up --build -V
```

The example environment files provide defaults for local development. The initial build may take a few minutes.

- Open the app at [localhost:5173/benefit-app/login](http://localhost:5173/benefit-app/login).
- Sign in with the development account **`user` / `user`**.
- Check backend health at [localhost:8080/actuator/health](http://localhost:8080/actuator/health).

The development profile **deletes and reseeds the local database on backend startup**. Use disposable local data for this setup.

Stop the stack with:

```bash
docker compose down
```

For development without Docker, environment settings, checks, and troubleshooting, see the [development guide](documents/guides/local_development.md).

## Understand the codebase

| Directory | Responsibility |
| --- | --- |
| [`frontend/`](frontend) | React, TypeScript, and Vite. User interface, application state, point calculations, and report generation. |
| [`backend/`](backend) | Spring Boot and Java. REST API, authentication, permissions, project versioning, and persistence in PostgreSQL. |
| [`documents/`](documents) | User and developer guides, technical references, and historical records. |

The [architecture reference](documents/references/architecture.md) explains the boundaries and data flow. For specific behavior, follow its links to authentication, state management, database, and calculation documentation.

## Contribute

Start from `main`, keep each pull request focused on one issue, and run the checks relevant to your change. See [Contributing](documents/guides/contributing.md) for the workflow and review expectations.

Changes to behavior should include the corresponding documentation update. Coding agents should also read [AGENTS.md](AGENTS.md).

Release maintainers should follow the [versioning guide](documents/guides/versioning.md) when preparing a release.

## northernSCOPE™ Concept

The [northernSCOPE™](https://www.fisma.fi/media/northernscope-brochure-v152.pdf) concept is a framework developed and provided by FiSMA to support the application of function point analysis in software projects.

## License

Benefit is distributed under the [MIT License](LICENSE).

## Contact

Representative supervisor: Heikki Naski, FiSMA ry

Project: [fisma-benefit-app/benefit-app](https://github.com/fisma-benefit-app/benefit-app)

[contributors-shield]: https://img.shields.io/github/contributors/fisma-benefit-app/benefit-app.svg?style=for-the-badge
[contributors-url]: https://github.com/fisma-benefit-app/benefit-app/graphs/contributors
[commit-shield]: https://img.shields.io/github/last-commit/fisma-benefit-app/benefit-app.svg?style=for-the-badge
[commit-url]: https://github.com/fisma-benefit-app/benefit-app/commits/main/
[issues-shield]: https://img.shields.io/github/issues/fisma-benefit-app/benefit-app.svg?style=for-the-badge
[issues-url]: https://github.com/fisma-benefit-app/benefit-app/issues
[license-shield]: https://img.shields.io/github/license/fisma-benefit-app/benefit-app.svg?style=for-the-badge
[license-url]: https://github.com/fisma-benefit-app/benefit-app/blob/HEAD/LICENSE

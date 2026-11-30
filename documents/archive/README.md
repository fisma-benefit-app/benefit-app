# Historical documentation

These documents preserve earlier project decisions, sprint records, and procedures. They are historical evidence, not current runbooks. Start with the [current documentation index](../README.md) for onboarding or operations.

When a guide was archived after its useful content moved into an active guide, the replacement is linked next to it. Outdated configuration examples and broad destructive resets were not carried over.

## [Deployment](deployment)

Earlier hosting setups. Use the [deployment guide](../guides/hosted_deployment.md) and [Scalingo maintenance](../guides/scalingo_maintenance.md) for current environments.

| Document | What it is | Replaced by |
| --- | --- | --- |
| [Scalingo setup](deployment/scalingo_setup.md) | How the Scalingo backend and database were first set up, with the problems hit along the way. Archived 2026-11-30. | [Scalingo maintenance](../guides/scalingo_maintenance.md): environment variables, connection details, CLI login |
| [Self-hosted Docker deployment](deployment/self_hosted_deployment.md) | Running the stack on your own server. Archived 2026-11-27. | |
| [UpCloud walkthrough](deployment/upcloud_deployment.md) | The UpCloud server deployment. Archived 2026-11-27. | |
| [Heroku deployment](deployment/backend_heroku_deployment.md) | Deploying the backend to Heroku. | |
| [Heroku CLI access](deployment/heroku_cli_setup.md) | Installing and using the Heroku CLI. Archived 2026-11-19. | [Scalingo status and logs](../guides/incident_response.md#scalingo-status-and-logs) |
| [Deployment setup](deployment/deployment_setup.md) | How the Heroku backend and GitHub Pages frontend were configured. | |
| [GitHub Pages frontend deployment](deployment/frontend_gh_pages_deployment.md) | The original frontend deployment. | [Deployment guide](../guides/hosted_deployment.md) |
| [Backend credentials repository](deployment/backend_credentials_repository.md) | Why backend credentials were kept in a separate repository. | |
| [Staging database manual](deployment/database_manual.md) | Connecting to the old staging database with DBeaver. | [Database guide](../guides/database.md) |

## [Local setup and development](local-setup)

Earlier installation, troubleshooting and workflow guides. Use the [local development guide](../guides/local_development.md) and [Contributing](../guides/contributing.md) instead.

| Document | What it is | Replaced by |
| --- | --- | --- |
| [Old project README](local-setup/original_readme.md) | The repository's original README. | [Project README](../../README.md) |
| [Quickstart](local-setup/dev_quickstart.md) | A short setup guide. | [Local development](../guides/local_development.md) |
| [Backend installation](local-setup/install_backend_locally.md) | Installing and running the backend locally. | [Local development](../guides/local_development.md) |
| [Frontend installation](local-setup/install_frontend.md) | Installing and running the frontend locally. | [Local development](../guides/local_development.md) |
| [Docker setup (2026)](local-setup/docker_setup_2026.md) | The Docker guide before consolidation. | [Local development](../guides/local_development.md) |
| [Docker setup (2025)](local-setup/docker_setup_2025.md) | The first Docker guide. | [Local development](../guides/local_development.md) |
| [Reset installation (2026)](local-setup/reset_installation_2026.md) | Resetting the local project before consolidation. | [Reset this local project](../guides/local_development.md#reset-this-local-project) |
| [Reset installation (2025)](local-setup/reset_installation_2025.md) | The first reset instructions. | [Reset this local project](../guides/local_development.md#reset-this-local-project) |
| [Caching (2026)](local-setup/caching_2026.md) | Cache troubleshooting before consolidation. | [Caches](../guides/incident_response.md#caches-target-the-failing-layer) |
| [Caching (2025)](local-setup/caching_2025.md) | Flushing all caches. | [Caches](../guides/incident_response.md#caches-target-the-failing-layer) |
| [Logging](local-setup/logging.md) | Logs and service recovery. Archived 2026-11-19. | [Incident response](../guides/incident_response.md) |
| [Log documentation](local-setup/log_documentation.md) | Where the backend and frontend logs were. | [Incident response](../guides/incident_response.md) |
| [Known errors](local-setup/known_errors.md) | Historical error notes. Archived 2026-11-19. | [Troubleshoot by symptom](../guides/local_development.md#troubleshoot-by-symptom) |
| [User authentication guide](local-setup/user_authentication_guide.md) | The original login implementation. | [Authentication](../guides/authentication.md) |
| [Branching strategy](local-setup/branching_strategy.md) | The contribution workflow. Archived 2026-11-19. | [Contributing](../guides/contributing.md) |

## [Project history](project-history)

| Document | What it is |
| --- | --- |
| [Sprint 1 backlog](project-history/sprint_1_backlog.md) | The first sprint's backlog. |
| [Sprint 2 backlog](project-history/sprint_2_backlog.md) | The second sprint's backlog. |
| [Sprint 9 changelog](project-history/sprint_9_changelog.md) | Changes in sprint 9, September 2025. Release history is now in [GitHub Releases](https://github.com/fisma-benefit-app/benefit-app/releases). |
| [Spring initial setup](project-history/spring_initial_setup.md) | Walkthrough of commit `ee73f2d`, the first backend setup (in Finnish). |
| [Refactor demo](project-history/refactor_demo.md) | Walkthrough of commits `fa4b4aa` and `00b2da1` (in Finnish). |
| [Spreadsheet migration](project-history/migrate_project_from_spreadsheet.md) | Moving projects from the spreadsheet into Benefit, April 2026. |
| [Sprint review presentations](project-history/presentations) | Slides from the sprint 2–7 reviews (PowerPoint). |
| [Demo recordings](project-history/demo) | The app demo from 14 May 2025, in two parts (video). |

## [Reports](reports)

| Document | What it is |
| --- | --- |
| [Testing report, 2 April 2025](reports/testing_report_2025-04-02.md) | Manual testing findings. |
| [Testing report, 3 April 2025](reports/testing_report_2025-04-03.md) | Manual testing findings, with recordings. |
| [Security audit, 5 November 2026](reports/security_audit_2026-11-05.md) | Audit results and evidence. Current method: [security assessment guide](../guides/security_audit.md). |

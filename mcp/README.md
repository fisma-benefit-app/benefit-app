# Benefit MCP prototype

The Model Context Protocol (MCP) server gives an MCP client access to saved
FiSMA 1.1 measurements in Benefit. A client can find a project, inspect its
components, compare completed and possible size, or save a small draft that
someone can review in the Benefit web app. Benefit still owns the data and
enforces the configured account's project permissions.

## Run the local demo

Use Node.js 24 and Docker with Docker Compose. From a fresh checkout of
`chore/mcp-handoff`, copy the example settings and start the branch's dev stack.

```sh
cp .env.example .env
cp frontend/.env.example frontend/.env
docker compose up --build -V
```

On an existing checkout, keep your current environment files and stop any other
Benefit dev stack using the same container names or ports. The dev backend
rebuilds its database on startup. Use disposable local data.

Wait for the [backend health endpoint](http://127.0.0.1:8080/actuator/health) to
report `UP`. In a second terminal at the repository root, run:

```sh
npm --prefix mcp ci
npm --prefix mcp run demo
```

The demo is a small **MCP client**. It signs in to the local backend at
`127.0.0.1:8080` as the seeded `user` / `user`, starts the MCP server over stdio,
and calls all five tools. There is no desktop client to configure and no token
to copy. The demo creates a timestamped `[MCP demo] Customer portal` project, adds
**Customers** and **Search customers**, reads them back, and prints the project
version ID and its totals. Actual points should be lower than possible points
because the search is 50% complete.

Open [Benefit](http://localhost:5173/benefit-app/login), sign in as
`user` / `user`, and find the project in the list. Each demo run saves a new
project. Delete demo projects in the web app if desired. If a run fails after a
write, look for the printed project name in Benefit before running it again.

To check the MCP without a Benefit database, run `npm --prefix mcp test` after
installing dependencies. This builds the server and exercises stdio with a
temporary local HTTP API and a fake token. It checks request validation, saving
and reading components, and how the server reports an uncertain write.

## Try the experimental views

Open the seeded **[Demo] Housing Benefit Portal** project from the list. It is
separate from the customer portal created by the MCP demo. Find the view
selector above the project's functional components.

| View             | What to try                                                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Page layout**  | Open **Application details**, select **Current application stage**, and inspect its linked component. Filter to unlinked areas to find **Recent activity**. Switch to **Supporting documents** to see a second page that reuses the portal navigation. |
| **Architecture** | Inspect the UI, Business, and Data groups. Search for **Application status** and select it to inspect its multilayer links. Clear the search and inspect **Identity verification result** or **Decision notification** for an external interface.      |
| **Grid**         | Return to the regular component editor.                                                                                                                                                                                                                |

**Page layout** is a manual map of pages and areas to UI components. Mappings
live in browser local storage for the account and project version. They are
browser-specific, with no server sync, export, or version carryover. The dev
fixture supplies the initial map for this sample project. **Architecture** is
a read-only view derived from the saved components and multilayer analysis (MLA)
messages. It visualizes the measurement model, with any exchanges limited to
what the project records. Both views are experimental and live in the frontend.
The MCP tools operate on projects and components through the existing REST API.

## Connect your own MCP client

Build the server with `npm --prefix mcp ci` and `npm --prefix mcp run build`.
Get a JWT using the [Benefit sign-in instructions](../documents/references/api.md#sign-in-and-fetch-projects).
Store it without the `Bearer ` prefix in a private environment file outside the
repository.

```dotenv
BENEFIT_API_URL=http://localhost:8080
BENEFIT_TOKEN=replace-with-your-jwt
```

The API URL defaults to `http://localhost:8080`. Use HTTPS for a remote backend.
When the JWT expires, get a new token and restart the MCP server.

For stdio clients that accept `mcpServers` JSON, replace both paths below with
absolute paths. Use the absolute path to the Node executable if the client
cannot find `node`.

```json
{
  "mcpServers": {
    "fisma-benefit": {
      "command": "node",
      "args": [
        "--env-file=/absolute/path/to/benefit-mcp.env",
        "/absolute/path/to/benefit-app/mcp/dist/server.mjs"
      ]
    }
  }
}
```

Try asking your client to find **[Demo] Housing Benefit Portal**, show its
component tree, and compare actual and possible points with and without MLA
subcomponents. Verify the selected project version before requesting changes.

| Tool                          | What it does                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| `list_projects`               | Lists accessible projects and archived versions with their IDs.                     |
| `get_project`                 | Reads the selected version and its saved component tree.                            |
| `get_project_function_points` | Returns actual and possible totals, both with and without MLA subcomponents.        |
| `create_project`              | Saves an empty version-1 project owned by the configured account.                   |
| `add_component`               | Appends one top-level non-MLA component to a project the account owns and can edit. |

Use the version's `projectId` from `list_projects`. Actual points use the saved
degree of completion. Possible points represent 100% completion. For writes,
`add_component` takes a supported class and type, a title, completion from 0 to
1, and the numeric inputs for the selected class. The demo contains copyable
examples. Writes save immediately and can create duplicates if retried. After
a timeout, inspect the project list or project before retrying. Editing, deletion,
and writing MLA trees remain outside the current tool set.

## Continue the work

- Start in [server.mjs](server.mjs) for tool schemas and REST calls,
  [demo.mjs](demo.mjs) for a live example, and
  [server.test.mjs](test/server.test.mjs) for stdio contract coverage. The build
  uses the frontend's [shared point calculations](../frontend/src/lib/centralizedCalculations.ts)
  and component definitions. Keep validation and saved results aligned with the
  [Benefit API](../documents/references/api.md).
- Decide which measurement workflow to support next. For AI-assisted work,
  keep requirements or screenshots and unresolved inputs in a reviewable draft
  before saving. Benefit calculates from supplied values. A reviewer still
  needs to agree on scope, classification, and input evidence. The measurement
  reference, evaluation, and login case study are pending review in a
  [follow-up to this branch](https://github.com/fisma-benefit-app/benefit-app/compare/chore/mcp-handoff...chore/mcp-measurement-reference).
  The [original fork PR](https://github.com/juusokarjanlahti/benefit-app/pull/3)
  records how those materials were developed.
- If the next workflow needs MLA creation, design how to save a complete tree
  through the backend and verify a round trip in both the MCP and the browser.
  Keep partially understood or incomplete drafts out of the saved calculation.
- Review the views with a real measurement project before deciding whether to
  keep them. For Page layout, decide whether mappings should be shared and
  versioned. For Architecture, confirm that layer and message summaries agree
  with the existing architecture report and reflect what users need to inspect.

import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const apiUrl = "http://127.0.0.1:8080";
const projectName = `[MCP demo] Customer portal ${new Date().toISOString()}`;

async function signIn() {
  const response = await fetch(`${apiUrl}/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from("user:user").toString("base64")}`,
      "X-Benefit-Login": "1",
    },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {
    throw new Error(`Start the local Benefit dev backend at ${apiUrl} first.`);
  });

  if (!response.ok) {
    throw new Error(
      `Dev login failed (HTTP ${response.status}). Check the seeded user account.`,
    );
  }
  const { token } = await response.json();
  if (!token) throw new Error("Dev login did not return a Benefit token.");
  return token;
}

async function runDemo() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("./dist/server.mjs", import.meta.url))],
    env: { BENEFIT_API_URL: apiUrl, BENEFIT_TOKEN: await signIn() },
  });
  const client = new Client({ name: "benefit-local-demo", version: "1.0.0" });
  async function call(name, args) {
    const result = await client.callTool({ name, arguments: args });
    if (result.isError) throw new Error(`${name}: ${result.content[0]?.text}`);
    return result.structuredContent;
  }

  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    console.log("Available tools:", tools.map(({ name }) => name).join(", "));
    const { projects } = await call("list_projects", {});
    console.log(
      `Existing project versions visible to user: ${projects.length}`,
    );

    console.log(`Creating ${projectName}`);
    const { id: projectId } = await call("create_project", { projectName });
    console.log(`Created project version ID ${projectId}`);
    await call("add_component", {
      projectId,
      component: {
        title: "Customers",
        className: "Data storage service",
        componentType: "entities or classes",
        dataElements: 6,
        degreeOfCompletion: 1,
      },
    });
    await call("add_component", {
      projectId,
      component: {
        title: "Search customers",
        className: "Interactive end-user navigation and query service",
        componentType: "data inquiries",
        dataElements: 4,
        readingReferences: 1,
        degreeOfCompletion: 0.5,
      },
    });

    const { functionalComponents } = await call("get_project", { projectId });
    const { actual, possible, parentActual, parentPossible } = await call(
      "get_project_function_points",
      { projectId },
    );
    assert.deepEqual(functionalComponents.map(({ title }) => title).sort(), [
      "Customers",
      "Search customers",
    ]);
    assert.ok(actual > 0 && actual < possible);
    assert.equal(actual, parentActual);
    assert.equal(possible, parentPossible);
    console.log(
      "Saved components:",
      functionalComponents.map(({ title }) => title).join(", "),
    );
    console.log(
      `Function points: ${actual.toFixed(2)} actual / ${possible.toFixed(2)} possible`,
    );
  } finally {
    await client.close();
  }
}

runDemo().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

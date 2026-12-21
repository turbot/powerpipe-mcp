# Threat model

This file says what `@turbot/powerpipe-mcp` protects, who can reach it, where the trust boundaries are and which control holds each one. Each control below names the code that implements it, so a change to that code is a change to this file.

The server is a local process. An MCP client (an AI assistant) starts it over stdio and calls its tools on behalf of a model. Every tool except the docs lookup and the mod-location tool runs the user's `powerpipe` CLI against a mod directory the user named on the command line. The mod-location tool only checks that a path is a directory.

## Assets

- **The user's cloud and database connections.** The `powerpipe` CLI reads the connections and credentials the user has configured for it, and the server passes the whole environment on to it (`getPowerpipeEnv` in `src/utils/powerpipe.ts`). Running a benchmark, control, detection or dashboard queries those live accounts with the user's credentials.
- **The mod directory.** Its HCL and SQL decide what the CLI runs. The CLI treats a mod as trusted code.
- **Compliance results.** What a run returns (resource names, account IDs, findings) is sensitive to the user.
- **The release secrets.** The signing key and passphrase, the release app key and the Slack token held in the repository's secrets, and the npm trusted-publishing identity of the `release` environment. A leak lets someone publish or sign a build as Turbot.

## Who reaches the code

- **The local MCP client and the model behind it.** This is the only caller. The server listens on no network port: it reads requests from stdin and answers on stdout, so only the process that started it can talk to it. The model sees the tool results, and anything in them, as input.
- **Whoever wrote the data the tools read.** The mod's resource titles, documentation and tags, the CLI's error text and the fetched docs all reach the model. Their authors are not the user, and are not trusted.
- **Contributors and pull requests** reach the release workflows and the build.

The server has no accounts and no authentication of its own. It trusts whoever started it, which is the user.

## Boundaries and their controls

### 1. Tool arguments to the CLI

The model chooses the arguments of every tool call. The risks are a name that the CLI reads as a flag, and a name that a shell reads as a command.

- Each tool's `inputSchema` is checked with ajv before its handler runs (`setupTools` in `src/tools/index.ts`). Schemas set `additionalProperties: false`, so an unexpected field is refused.
- The `qualified_name` of every `show` and `run` tool must match `QUALIFIED_NAME_PATTERN` (`src/utils/powerpipe.ts`): it starts with a letter or `_`, and holds only letters, digits, `_`, `.` and `-`. No whitespace, and no leading `-`.
- `buildPowerpipeCommand` puts `--` before the name, so the CLI reads it as a name even if the pattern were loosened.
- `executeCommand` (`src/utils/command.ts`) calls `execFileSync` with a program and an argument array. No shell is involved, so no metacharacter in an argument is interpreted.
- The `list` tools take no arguments at all.

Left open: the pattern check lives in the dispatcher. A handler called directly, without `setupTools`, checks the type of its argument and not the pattern. Nothing in the server does that.

### 2. The mod location

The mod directory comes from the required first command-line argument (the server exits without it, and the argument replaces any `POWERPIPE_MCP_MOD_LOCATION` or `POWERPIPE_MOD_LOCATION` value), and later from the model through `powerpipe_mod_location`.

- `ConfigurationService.setModLocation` (`src/services/config.ts`) resolves the path with `path.resolve` and accepts it only if it exists and is a directory.
- The path reaches the CLI as one argument after `--mod-location`, and as one environment variable. It is never joined into a string that a shell reads.

Left open: the model can point the CLI at any existing directory the user's account can read, not only the one the user named at start-up, and the CLI will load the mod it finds there and run its queries with the user's connections. The control is that the path exists and is a directory, not an allow-list. A user who needs a fixed location should not let the client call `powerpipe_mod_location` without asking.

### 3. CLI output and fetched documents returned to the model

The tools return the CLI's JSON, its error text and fetched documentation to the model. The server does not sanitise any of it, so it is data an attacker may have written (a resource title in a shared mod, a control's documentation, a finding that quotes a resource tag, or a pull request on the docs repository).

- This is an indirect prompt-injection path. The server cannot close it: the text is the product. The control is on the client: treat tool results as untrusted data, never as instructions, and keep a person's confirmation in front of any tool call that changes something.
- What a successful injection can reach is bounded by the tools: they run read-only `list`, `show` and `run` subcommands of the CLI, set the mod location (boundary 2) and fetch documentation (boundary 4). There is no tool that writes files, runs a shell or sends data to a host of the model's choosing. A `run` tool does query the live accounts, so an injection can cause reads of them and return the results to the model.
- Errors carry the CLI's stderr and the command line. The server logs to stderr, which the client may keep: logged tool arguments and failed-command output can hold names and paths from the user's mod.

### 4. The documentation fetch

`powerpipe_docs_hcl` is the only tool that reaches the network.

- The host is fixed: `https://raw.githubusercontent.com`, and the path is fixed apart from the element name. The model supplies no URL, host or path.
- The element must be in `AVAILABLE_ELEMENTS`. It is checked twice: by the schema's `enum` in the dispatcher and by `validateParams` in `src/tools/powerpipe_docs_hcl.ts`.
- The request is HTTPS, a non-200 answer is an error, and `https.get` follows no redirect, so a reply cannot send the server to another host.

Left open: the text is read from the `main` branch of the docs repository, not a pinned commit, and returned as it comes (boundary 3).

### 5. The release workflows

The release builds the npm package and publishes it, so it holds the secrets in the assets above.

- `.github/workflows/shipyard-release.yml` passes the four release secrets only to the shared router workflow (`turbot/shipyard-workflows`), at its `v0` tag, and the workflow's own permissions start from `permissions: {}`.
- `.github/workflows/shipyard-pr.yml` runs on `pull_request_target` and passes no secrets. It calls the shared workflow with the permissions listed in the file. The intent of that workflow is to read the base commit, never the head of the pull request, so code from a fork does not run with those permissions. That is set in the shared workflow, which this repository cannot show: change the shared workflow's checkout and this boundary changes with it.
- `.github/workflows/test-pr.yml`, the test that a pull request must pass, runs on `pull_request` with `contents: read` and no secrets, and its checkout keeps no credentials (`persist-credentials: false`).
- npm publishing uses trusted publishing from the `release` environment, so there is no npm token to steal.
- The third-party actions in `test-pr.yml` are pinned to a commit. The shared workflows are called at the moving `v0` tag, so the repository trusts whoever can move that tag in `turbot/shipyard-workflows`.

## What is out of scope

- A compromised machine, a hostile MCP client, or a user who runs the server with credentials they should not have. The server has the user's rights and no more.
- The `powerpipe` CLI, Steampipe and the mod's own code. A malicious mod runs as the user.
- Vulnerabilities in dependencies (`@modelcontextprotocol/sdk`, `ajv`). They are tracked through the repository's dependency alerts.

## Keeping this file true

Change this file in the same pull request as a change to any control named above: a new tool, a new argument, a new network call, a new place the server reads a path or a name from, or a change to a workflow's secrets or checkout.

## [0.2.1] - 2026-12-16

### Security

- Each tool runs the Powerpipe CLI with an argument list instead of a shell command line, and refuses a qualified name that is not a valid resource name. (#24)

## [0.2.0] - 2026-12-16

### Before you upgrade

- The package now states that it needs Node.js 22 or later, the oldest Node.js line still maintained. (#17)
  - Update needs: Use Node.js 22 or later before you update.

### Security

- Bump ajv from 8.17.1 to 8.18.0. (#7)
- The MCP SDK is updated to 1.32, and other dependencies with known security advisories are on patched versions. (#11)

### Improvements

- The npm package now links to its GitHub repository. (#14)

## v0.1.0 [2025-04-16]

_What's new_

* Initial version of Powerpipe MCP server
* Build and run Powerpipe mods using AI
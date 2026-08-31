# Contributing

Thanks for helping improve `api-payload-guard`.

## Development

Requirements:

- Node.js 18 or newer
- npm

```bash
git clone https://github.com/tusharanand303/api-payload-guard.git
cd api-payload-guard
npm ci
npm test
```

`npm test` builds the package, runs the Node.js test suite, and checks public TypeScript inference.

## Pull requests

1. Create a focused branch from `main`.
2. Add or update tests for behavior changes.
3. Update the README and changelog when the public API changes.
4. Run `npm test` and `npm pack --dry-run`.
5. Open a pull request explaining the problem, solution, and compatibility impact.

Keep the library dependency-free unless a dependency provides a clear, measured benefit that cannot reasonably be implemented locally.

## Reporting bugs

Include the package version, Node.js version, minimal schema and payload, actual result, and expected result. Do not include credentials or sensitive production payloads.

For security issues, follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

Maintainers should follow [PUBLISHING.md](./PUBLISHING.md) for releases.

# Publishing api-payload-guard

The package is unscoped and public. `package.json` also sets `publishConfig.access` to `public`.

## Release checks

From a clean checkout on `main`:

```bash
npm ci
npm test
npm pack --dry-run
npm view api-payload-guard version
```

Review the dry-run file list carefully. Confirm that it contains `dist`, `README.md`, `LICENSE`, `CHANGELOG.md`, and `package.json`, with no credentials, `.env` files, test fixtures containing private data, or unrelated files.

Make sure the version in `package.json` and `package-lock.json` is higher than the registry version. npm versions are immutable and cannot be reused.

## Recommended: GitHub trusted publishing

This repository includes `.github/workflows/publish.yml`. It publishes a tag such as `v1.1.0` through [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/), without storing an npm token, and npm automatically adds provenance for a public repository/package.

First commit and push the release files so `publish.yml` exists on GitHub, but do not create the tag yet:

```bash
git add .
git commit -m "Release v1.1.0"
git push origin main
```

Wait for the `main` CI run to pass. Then configure trusted publishing once on npmjs.com:

1. Open `api-payload-guard` -> **Settings** -> **Trusted Publisher**.
2. Choose **GitHub Actions**.
3. Set organization/user to `tusharanand303`.
4. Set repository to `api-payload-guard`.
5. Set workflow filename to `publish.yml` (filename only).
6. Leave environment blank unless you also add the same protected GitHub environment to the workflow.
7. Allow the `npm publish` action and save.

The workflow uses a GitHub-hosted runner, Node.js 24, npm 11.5.1 or newer, and `id-token: write`, which are required for npm OIDC publishing.

To release `1.1.0` after the trusted publisher is configured:

```bash
git tag -a v1.1.0 -m "v1.1.0"
git push origin v1.1.0
```

The tag starts the **Publish Package** workflow. Confirm it succeeds in GitHub Actions. Do not run `npm publish` locally for the same version.

After the first trusted publish works, npm recommends changing the package's **Publishing access** setting to **Require two-factor authentication and disallow tokens**. Trusted publishing continues to work because it uses OIDC rather than a traditional token.

## Alternative: publish directly from your computer

Use this route when you need an interactive local release. If you later push the matching tag, the workflow detects the existing registry version and safely skips its publish step.

1. Enable [npm 2FA](https://docs.npmjs.com/configuring-two-factor-authentication/) for authorization and writes.
2. Authenticate and confirm the account:

```bash
npm login
npm whoami
```

3. Run the release checks above.
4. Commit the version and changelog.
5. Publish and complete the interactive 2FA challenge:

```bash
npm publish
```

6. Only after publishing succeeds, create and push the matching tag:

```bash
git tag -a v1.1.0 -m "v1.1.0"
git push origin main
git push origin v1.1.0
```

Direct publishing requires account 2FA or a granular access token configured to bypass 2FA. Interactive 2FA is safer for local releases; trusted publishing is preferred for CI.

## Verify the release

Registry metadata can take a short time to update:

```bash
npm view api-payload-guard version dist-tags
npm install api-payload-guard@1.1.0
```

Also check:

- `https://www.npmjs.com/package/api-payload-guard`
- The README and TypeScript badge/content render correctly.
- The repository and issue links work.
- The GitHub release/tag points to the published source.
- The package shows provenance when trusted publishing was used.

Create a GitHub release from the tag and copy the `1.1.0` changelog notes into it.

## Later releases

Choose the semantic version from the compatibility impact:

- `npm version patch` for backward-compatible fixes.
- `npm version minor` for backward-compatible features.
- `npm version major` for breaking runtime or type changes.

Update tests, README, and `CHANGELOG.md` before running `npm version`. That command updates the version, creates a commit, and creates a tag; `git push --follow-tags` then activates the trusted-publishing workflow.

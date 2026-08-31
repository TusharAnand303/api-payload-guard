# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and releases use [Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-08-31

### Added

- Nested object schemas and typed array items with precise error paths.
- String, number, integer, enum, array, nullable, and format constraints.
- Safe coercion, defaults, string normalization, transforms, and custom validators.
- Unknown-field `strip` and `preserve` modes in addition to the default `reject` mode.
- `defineSchema`, `createPayloadGuard`, `assertPayload`, and `PayloadValidationError` APIs.
- TypeScript payload inference with `InferPayload` and `InferField`.
- Custom field messages, global error mapping, early abort, error caps, and depth limits.
- Prototype-pollution key and circular-reference protection.
- Runtime and compile-time test coverage for the expanded API.

### Changed

- Successful validation returns a new validated/normalized object.
- Package metadata and documentation now describe advanced validation and sanitization features.

## [1.0.1] - 2026-08-18

- Added MIT licensing and public package metadata.

## [1.0.0] - 2026-08-18

- Initial release with required-field, type, root-payload, and unknown-field validation.

[1.1.0]: https://github.com/tusharanand303/api-payload-guard/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/tusharanand303/api-payload-guard/releases/tag/v1.0.1
[1.0.0]: https://github.com/tusharanand303/api-payload-guard/releases/tag/v1.0.0

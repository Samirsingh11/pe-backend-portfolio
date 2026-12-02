# Release validation

Prepared on 2026-12-02 as a sanitized historical portfolio copy.

- `npm run build`: passed on Node.js 24.22.1.
- The historical manifest and package-lock.json are out of sync, and the
  NestJS 10 testing dependency conflicts with the NestJS 9 runtime. Consequently
  `npm ci` did not pass. Compilation used a temporary dependency installation
  with `--package-lock=false --legacy-peer-deps --ignore-scripts`. The original
  dependency declarations and lockfile were retained, so this is not a claim
  of a reproducible clean install from the historical lockfile.
- A logger argument was explicitly converted to a string for compatibility
  with the installed Winston TypeScript declarations.
- Fixed test-phone OTP and waitlist exceptions were removed from the public
  source; real authentication flows were not exercised.
- Gitleaks 8.30.1, including additional Branch/Apple secret rules: no findings
  across the final published branches and history.
- Additional checks: known removed credential literals absent; sensitive file
  paths absent; contact samples and personal commit email addresses removed;
  JSON/configuration and workflow YAML inspected; whitespace checks passed.

No live application, database, Redis, Elasticsearch, payment provider, cloud
account, notification consumer, or production process was run. Unit/integration
tests requiring application setup were not run. This is not a security audit
or a dependency-upgrade release.

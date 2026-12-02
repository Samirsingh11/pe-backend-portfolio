# Yap backend

Historical NestJS/TypeScript backend for Yap, a social application built around
contacts, friend discovery, polls, notifications, and in-app purchases.
Published to demonstrate engineering work for portfolio evaluation.

**All rights reserved.** No permission for commercial or noncommercial reuse,
modification, execution, or redistribution is granted beyond applicable law
and GitHub's Terms of Service. See [LICENSE](LICENSE).

## Engineering areas

| Area | Implementation |
| --- | --- |
| Authentication and request identity | [`src/auth`](src/auth), [`src/middlewares`](src/middlewares) |
| Contact ingestion and social suggestions | [`src/contact_book`](src/contact_book), [`src/relations`](src/relations) |
| Search and ranked selection | [`src/search`](src/search) |
| Polls and activity | [`src/questions`](src/questions), [`src/activity`](src/activity) |
| Redis helpers and event consumers | [`src/cache_helper`](src/cache_helper), [`scripts`](scripts) |
| Purchases and entitlements | [`src/transactions`](src/transactions), [`src/user_product_relations`](src/user_product_relations) |
| Persistence | TypeORM entities and [`database/migrations`](database/migrations) |

The API uses NestJS controllers and services, PostgreSQL/TypeORM, Redis, and
Elasticsearch. Background scripts process notifications and lifecycle events.
The corresponding Flutter client is
[`yap-fe-portfolio`](https://github.com/Samirsingh11/yap-fe-portfolio).
These are source-code capabilities, not claims of measured production scale.

## Sanitized public copy

Credential files, embedded tokens, personal commit email addresses, and live
product endpoints were removed from the published history. The original
private repository is separate from this public copy. Contributor names and
historical aliases remain credited in [AUTHORS.md](AUTHORS.md).

Apple credentials are read from private environment settings. Firebase Admin
uses Application Default Credentials instead of a bundled service account.
`.env.example` documents configuration names and local-only defaults; it is not
a working environment. The historical school dataset is not redistributed.

## Validation and limitations

This repository is for source inspection. Original dependencies are retained;
publishing it does not certify current dependency compatibility or application
security. Local validation results are recorded in
[RELEASE_VALIDATION.md](RELEASE_VALIDATION.md). No live services, payments, or
user accounts were exercised. Build tooling and dependency licenses remain
independent of the restrictions on original project code.

See [SECURITY.md](SECURITY.md) and
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

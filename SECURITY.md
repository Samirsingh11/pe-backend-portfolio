# Security and public-release scope

This is a sanitized historical portfolio copy. Production credentials, signing
identities, Firebase project configuration, and product service endpoints are
not provided. Example configuration contains no usable credentials.

Do not use this repository as an operational deployment. Its historical
dependencies and application safeguards have not undergone a production
security audit. No live database, cloud account, payment system, or user account
was used to validate this release.

All published branches and reachable history are checked with Gitleaks. This
reduces accidental secret exposure; it does not establish that the application
is secure. Do not commit local environment files, service-account JSON, signing
keys, or generated Firebase configuration.

If you discover a suspected secret, contact the repository owner privately
through the contact details on their GitHub profile. Do not paste it into a
public issue or pull request.

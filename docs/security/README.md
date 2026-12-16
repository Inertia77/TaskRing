# Security Baseline

- Browser code may receive only the INERTIA-CORE project URL and publishable key.
- Privileged server credentials and database passwords must never be committed or exposed to browser code.
- Local environment files are ignored by Git.
- `.env.example` contains placeholders only.
- Demo content must contain no private tasks, private URLs, or migrated Legacy data.
- CI checks tracked files for known credential patterns and prohibited legacy identifiers.

- Treat public repository history, issues, pull requests, CI logs, artifacts and deployed files as public. Inspect exact proposed changes before committing; do not copy live task records, private URLs or real exports into fixtures.
- Security scans must not print matching credential or private-data values to public logs. Review findings in an authorized private/local environment.
- Preserve the existing production and test environment files only when their values are public client configuration or fabricated test settings. Never place privileged credentials in a browser bundle.

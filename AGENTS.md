# TaskRing — public engineering data boundary

Keep personal tasks, workspace records, activity history, private links, screenshots, real exports, credentials, and backups out of public source, history, issues, pull requests, CI logs and artifacts. Use fabricated test fixtures. Review the exact outgoing diff before every commit, including API-based changes. Do not rely on CI alone: it runs after a push.

Keep the existing production backend, ownership permissions, routes, PWA identity and migration history intact unless an explicitly authorized change requires otherwise. Public browser configuration is not authorization. Never add privileged secrets to frontend configuration.

Do not copy a historical Git repository into a new public repository. Start from a reviewed, sanitized snapshot and preserve old history privately. Never deploy a staging snapshot containing unreviewed personal data. Do not print secret matches in logs. If a secret was exposed, revoke or rotate it and investigate the exposure; deleting a file alone is insufficient.

See docs/security/README.md and docs/security/auth-rls.md. Respect the existing CI and database regression tests.

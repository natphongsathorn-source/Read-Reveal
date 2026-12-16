# Security and privacy review protocol
This is a public repository. Keep real secrets, raw logs/tokens, personal data, and exploitable vulnerability details out of Issues, PRs and fixtures. Report sensitive findings directly to owner via private channel; agree remediation before publication.

## Review checklist
- Authentication: validate server-side identity tokens (signature, issuer, audience, expiry), distinguish authenticated and eligible accounts; never trust UID supplied by client.
- Authorization: verify UID ownership for every data operation and deny cross-account read/write. Test Firestore rules with isolated identities, unauthenticated users, and system/private paths; cloud settings must be checked with authorization.
- AI gateway: verify auth independently from CORS, validate allowlisted levels/genres/length and prompt limits; apply server-side per-user/global abuse controls, bounded retries/timeouts and sanitized errors. Use mocks for provider responses and quota cases.
- Secrets: provider keys only in backend secret store, no real credentials in repository or frontend. Public Firebase web config does not replace auth/rules. If exposure suspected, notify owner privately; rotation requires approval.
- Data rendering: AI, imports, storage, and external content are untrusted; use safe DOM APIs, validate response schema, bound sizes, and reject invalid content.
- Privacy: minimize data collected, document purpose/retention, avoid logs containing prompt contents, tokens, account/email or learning records. No real user data in tests.
- Supply chain: review dependency and action changes, version pinning, permissions and deployment artifacts. No dependency/billing/runtime upgrade without review and applicable approval.
- Release: prevent accidental deployment, check exact diff and rollback; production settings cannot be altered by the reviewer without owner approval.

## Severity and triage
Critical: unauthorized sensitive data access, credential exposure, code execution or comparable severe impact. High: meaningful auth bypass, abuse/cost risk or significant user harm. Medium: bounded risk needing scheduled fix. Low: hardening/improvement. These are triage definitions, not verified findings.
Critical/high unresolved findings block release. Review report: severity, affected scope, sanitized evidence, mitigation, regression test, status, reviewer and exact commit. If environment access is unavailable, mark NOT VERIFIED, never PASS. Review is not a security certification.

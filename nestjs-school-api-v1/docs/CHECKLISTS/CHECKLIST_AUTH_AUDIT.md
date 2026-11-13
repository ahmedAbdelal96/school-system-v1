## Checklist – AUTH & AUDIT

### Scope

- [ ] Authentication, session management, login history, failed logins, verification tokens, audit logs

### Endpoints

- [ ] POST /auth/login
- [ ] POST /auth/refresh
- [ ] POST /auth/logout
- [ ] POST /auth/revoke-all
- [ ] GET /auth/me

### Data & Logic

- [ ] RefreshTokens persisted; tokenVersion validation
- [ ] FailedLogins counter/lockout strategy
- [ ] LoginHistory write on success; AuditLogs on sensitive actions
- [ ] VerificationTokens lifecycle (if email verification enabled)

### Security

- [ ] JWT settings; password hashing; rate limits on auth endpoints

### Cross-Cutting

- [ ] Swagger docs; error taxonomy; logging

### Testing

- [ ] e2e: login/refresh/logout/revoke; lockout; history entries

### Acceptance

- [ ] Secure, auditable auth flows; tokens and logs consistent

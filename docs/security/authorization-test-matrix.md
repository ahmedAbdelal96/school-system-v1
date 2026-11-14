# Authorization and Tenant Test Matrix

| Boundary | School user, own school | School user, other school | Company operator, explicit target | Missing/conflicting target | Current coverage |
|---|---|---|---|---|---|
| REST school-scoped guard | Allow | Reject | Allow after explicit target | Reject | `tenant-authorization.service.spec.ts`, `school-scope.guard.spec.ts` |
| REST permissions | Explicit permissions allow | N/A | Superadmin/ITSupport bypass | Admin/Manager without permission reject | `permissions.guard.spec.ts` |
| JWT request | Fresh active snapshot | Token school cannot override request | Fresh active snapshot | Inactive/deleted/version mismatch reject | `user-identity-authz.integration.spec.ts` real HTTP lifecycle coverage |
| Attendance websocket | Own school/class allow | Reject | Explicit school target | Invalid token/class/school reject | Gateway code; focused gateway integration test still needed |
| Transport websocket | Own school room | Reject | Explicit school target | Missing target/auth reject | Gateway code; trip ownership test blocked by incomplete trip model |
| Upload hard delete | Own upload allow | Reject | Through validated effective target | Missing effective school reject | Service/controller code; focused upload regression test still needed |
| Reports | Must use effective school | Must reject | Must require explicit target | Local resolver drift remains | Manual/code review; module integration tests needed |
| Notification queue | User’s school only | Job mismatch reject | Per-recipient school resolved | Inactive/deleted/no-school reject | Processor code; queue integration tests needed |

## Minimum regression cases

1. A school user cannot read or mutate a record whose `schoolId` belongs to another school.
2. A school user cannot override `schoolId` in params, query, body, or nested payload.
3. A company operator cannot access a school-scoped route without one explicit target or with conflicting targets.
4. An `Admin` or `Manager` without an explicit permission is rejected; `Superadmin` and `ITSupport` retain the documented bypass.
5. A revoked or token-version-mismatched JWT is rejected by REST and websocket authentication.
6. A websocket subscription cannot join another school’s class or transport room.
7. Upload hard delete and notification delivery cannot resolve a cross-school resource or recipient.

## Verification status

The Phase 2 focused unit tests cover shared REST/socket school resolution and the elevated-role permission policy. Build and targeted tests are the required final verification for this phase. Reports, upload integration, queue integration, websocket handshake integration, and raw-SQL paths remain follow-up test work where the current repository does not provide a stable fixture or complete domain model.

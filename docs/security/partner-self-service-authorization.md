# Partner Self-Service Authorization

## Required identity

The authenticated account must have:

- role: `Partner`;
- persona: `Partner`;
- a school context matching the request context;
- an explicit active `Partners.userId` link in that school.

Each capability is permission protected:

```text
partners:self:view
partners:self:dashboard:view
partners:self:offers:view
partners:self:redemptions:view
partners:self:redemptions:validate
partners:self:settlements:view
```

There is no elevated-role bypass for self ownership. Management permissions
remain on the operator controller and do not make a user a Partner account.

## Isolation matrix

| Case | Expected result |
| --- | --- |
| Partner A reads own profile/offers/settlements | Allowed |
| Partner A reads Partner B ID | Not found or forbidden without ownership disclosure |
| Partner A targets another school context | Forbidden |
| Partner A validates/redeems Partner B offer | Not found/conflict, no mutation |
| Unlinked Partner-role user calls self routes | Forbidden |
| Ambiguous account with multiple active links | Conflict until configuration is repaired |
| School operator uses management route with permission | Allowed by operator policy, separately audited |

## Data minimization

Self responses do not return internal notes, operator-only audit metadata,
unrelated partner records, unrestricted student objects, or Finance mutation
actions. The API derives ownership from the authenticated session and repeats
the ownership predicate in the database query.

## Security verification

Unit and real PostgreSQL integration tests cover same-school ownership,
cross-partner rejection, cross-school rejection, self projections, and a
concurrent redemption last-use race. An authenticated HTTP smoke test verified
login, `/auth/me`, and the self profile, dashboard, offers, and settlements
routes using an isolated development fixture that was removed afterward.

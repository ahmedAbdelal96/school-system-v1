# Working Tree Audit

This audit classifies the current uncommitted state without changing source, committing, resetting, formatting, or editing `.gitignore`.

## Snapshot

| Repository | Branch | HEAD | Status entries |
|---|---|---|---:|
| Backend | `main` | `7ce5c0d22c807182d5f7e7e2093390eb1309e13e` | 383: 356 tracked changes, 27 untracked |
| Frontend | `main` | `4c4e9eb9700e403a82bca8c94cad5692f53967e5` | 247: 181 tracked changes, 66 untracked |

Both repositories track `origin/main`. The change set is too broad to review as one commit and should be split by the logical groups in [recommended change groups](recommended-change-groups.md).

## Documents

- [Backend changes](backend-changes.md)
- [Frontend changes](frontend-changes.md)
- [Risk classification](risk-classification.md)
- [Recommended change groups](recommended-change-groups.md)

## Classification rules

- **Completed-looking:** coherent module/API/UI surface, supporting tests or migrations, and no obvious missing wiring found during inspection.
- **Partial:** code exists but tests, counterpart layers, migrations, navigation, or runtime verification are incomplete.
- **Artifact:** logs, screenshots, smoke outputs, build outputs, or other non-product files.
- **High risk:** schema/migrations, authentication, tenant scope, payments/ledger, webhooks, device identity, or cross-role access.

“Completed-looking” is not a release approval. It only means the change is coherent enough to review as a candidate group.

# Architecture Decision Record (ADR): [Title / Short Decision Name]

**ADR Number:** ADR-[YYYYMMDD]-[001]  
**Status:** [Proposed | Approved | Superseded | Deprecated]  
**Date:** [YYYY-MM-DD]  
**Decision Makers:** [CTO / Lead Architect / Product Owner]  
**Related Modules:** [e.g., Finance, Academics, Platform, Auth, Mobile]  

---

## 1. Decision Summary

*State the exact architectural decision in one or two clear sentences.*

> **Decision:** [e.g., "We mandate the Transactional Outbox Pattern for all asynchronous side-effects (push notifications, SMS, emails) dispatched from database mutations."]

---

## 2. Context & Problem Statement

*Describe the technical, operational, or business context that forced this architectural decision.*

- What challenge or constraint are we solving?
- What were the risks, technical debt, or failure modes of the previous/naive approach?
- What are the scale, security, or compliance requirements driving this decision?

---

## 3. Alternatives Considered

### Alternative 1: [Name of Alternative Option]
- **Description:** Brief overview of this approach.
- **Pros:**
  - Positive aspect 1
  - Positive aspect 2
- **Cons:**
  - Critical drawback or risk 1
  - Critical drawback or risk 2

### Alternative 2: [Name of Alternative Option]
- **Description:** Brief overview of this approach.
- **Pros:**
  - Positive aspect 1
- **Cons:**
  - Critical drawback or risk 1

---

## 4. Why We Chose This Solution (Decision Rationale)

*Explain the compelling technical, architectural, and business rationale for selecting the winning option.*

- **Data Integrity / Security:** How does it protect school tenant data and transactions?
- **Developer Ergonomics & Simplicity:** How does it reduce cognitive load and bugs across the engineering team?
- **Performance & Scalability:** How does it behave under high concurrency (e.g., 500k students, term-end report traffic)?

---

## 5. Consequences & Trade-offs

### Positive Consequences
- Gain 1 (e.g., Guaranteed zero phantom notifications during failed database transactions).
- Gain 2 (e.g., Decoupled background queue retries from client HTTP response latency).

### Negative Consequences / Trade-offs & Mitigations
- Trade-off 1 (e.g., Requires an additional database table `OutboxEvents` and a polling BullMQ worker).
  - *Mitigation:* Clean up processed events via a scheduled cron job every 7 days.
- Trade-off 2 (e.g., Slight eventual consistency delay for push alerts under high load).
  - *Mitigation:* Real-time UI updates use WebSocket socket room broadcast immediately.

---

## 6. Implementation & Compliance Checklist

- [ ] Core backend service/middleware updated to enforce this pattern.
- [ ] Prisma schema migrations applied (if applicable).
- [ ] Automated integration tests added to verify compliance.
- [ ] AI Agent guidelines updated in `docs/development/agent-context.md`.

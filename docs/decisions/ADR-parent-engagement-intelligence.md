# Architectural Decision Record (ADR) — Parent Engagement Intelligence & Relationship Health Center

**ADR ID:** `ADR-20260927-007`  
**Title:** Architecture & Scoring Model for Parent Engagement Intelligence & Family Health Center  
**Status:** Accepted  
**Date:** 2026-09-27  
**Context:** Milestone Q1 / Feature 9  

---

## 1. Context & Problem Statement

School leaders and finance teams require an automated way to measure family relationship health, identify disengaged parents before dropout occurs, resolve silent grievances, and optimize tuition collections. 
A key architectural challenge is avoiding duplicate UI cards, disconnected database silos, or separate standalone dashboards (`ARCH-DASH-001`).

---

## 2. Decision & Architecture

1. **Unified Service (`ParentEngagementService` / `FamilyIntelligenceService`):**
   - Implements a 5-pillar mathematical scoring algorithm (Communication 25%, Academic Involvement 25%, Financial Reliability 25%, School Participation 15%, Satisfaction 10%).
   - Generates structured radar dimensions (`0–100`) and human-readable signals.

2. **Integration into Family 360 Workspace:**
   - Enhances existing `Family360Workspace.tsx` and `Family360Header.tsx`.
   - Incorporates `FamilyEngagementRadarCard.tsx` using canonical `IntelligenceCard` and `RankingList` / progress indicators.
   - Enriches `ActivityTimeline` with cross-domain events (Complaints, Absence requests, RSVPs, Payments, Discounts).

3. **Multi-Tenant Scoping & Security:**
   - Scopes all queries strictly by `schoolId`.
   - Preserves financial data masking for `TEACHER` roles.

---

## 3. Consequences & Benefits

- **Zero UI Duplication:** Leverages the existing dashboard component primitives.
- **Enterprise-Grade Observability:** Gives principals single-click insight into which families need proactive outreach.
- **AI Readiness:** Emits strongly typed `IntelligenceSignal` objects prepared for future automated notification and retention outreach AI agents.

# Smart School System — Domain Safety & Invariants

**Authority Reference:** `docs/constitution/SMART_SCHOOL_CONSTITUTION.md` (Articles 1, 9, 10, 11, 14, 21)

---

## 1. Multi-Tenancy & School Isolation Invariant

1. **Every Request Scoped to Active School:**
   Every API mutation and query must include the tenant identifier (`schoolId`).
2. **TanStack Query Cache Reset on School Switch:**
   When a super-admin or multischool user switches between schools, the entire React Query cache must be wiped immediately (`queryClient.clear()`) to prevent data leaking between campuses.

---

## 2. Financial & Tuition Safety Invariants

1. **Zero Client-Side Floating Point Arithmetic:**
   Never calculate tuition installments, sibling discounts, VAT, or wallet balance using JavaScript native math (`0.1 + 0.2 = 0.30000000000000004`).
   - All arithmetic must be performed authoritatively by `nestjs-school-api-v1` service and returned in DTO responses.
   - The frontend's role is purely **presentation and formatting**.
2. **Authoritative Currency Display:**
   Always format monetary values using the active school's currency code (from tenant profile or backend DTO). Never hardcode `SAR`, `EGP`, or `USD`.
3. **Fail-Closed Accounting State:**
   If a student invoice or tuition receipt cannot be posted because the school's general ledger accounts or active cashier shift are unconfigured, **fail closed gracefully**:
   - Disable the payment submit button.
   - Render an alert: *"لا يمكن إتمام السند: الحسابات المحاسبية أو يومية الصندوق غير مهيأة بعد. يرجى مراجعة الإدارة المالية."*

---

## 3. Immutability of Finalized Records

1. **Tuition Receipts & Invoices:**
   Once a payment receipt is issued and ledger-posted, it is **relationally immutable**. It cannot be deleted or edited inline.
   - Any correction requires an explicit **Reversal Voucher (سند عكسي)** with mandatory reason capture.
2. **Final Grade Sheets & Transcripts:**
   Once an exam mark sheet is locked and approved by the academic committee, grades cannot be modified without a formal grade amendment request.

---

## 4. Student Data Protection & Medical Privacy

1. **Sensitive Health Records:**
   Medical diagnoses, chronic illnesses, and psychological notes must only be accessible by authorized medical and counseling staff (`canViewMedicalRecords`).
   - Never render sensitive medical data in standard class roster views.
2. **Parent-Student Boundary:**
   Parents must strictly view records of their linked children. Never expose cross-child or other parents' data in any UI component or query cache.

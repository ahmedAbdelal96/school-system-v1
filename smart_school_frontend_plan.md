# 🏫 Smart School Frontend Master Plan

## 📊 Progress
- [ ] Phase 1 (Core NFC + POS)
- [ ] Phase 2 (Wallet + Parent Funding)
- [ ] Phase 3 (Admin Tools)
- [ ] Phase 4 (Ledger + Reports)
- [ ] Phase 5 (Polish + UX)

---

# 🟢 Phase 1: Core System (🔥 أهم مرحلة)

## NFC Identity
- [ ] NFC Tag List
- [ ] Register NFC Tag
- [ ] Assign Tag to Student
- [ ] Replace Tag
- [ ] Mark Lost / Stolen / Broken
- [ ] Student Current Card View
- [ ] Basic Card Usage Timeline

## Cafeteria POS
- [ ] POS Screen (Main)
- [ ] Item List / Catalog
- [ ] Cart System
- [ ] Add / Remove Items
- [ ] NFC Scan Trigger
- [ ] Checkout Flow
- [ ] Success Screen
- [ ] Failure Screen

## Wallet (Student Side)
- [ ] Student Wallet Balance
- [ ] Wallet Transactions List

---

# 🟡 Phase 2: Wallet + Parent Funding

## Parent Wallet
- [ ] Parent Children List
- [ ] Child Wallet Overview
- [ ] Create Top-Up Intent
- [ ] Payment Redirect (Paymob)
- [ ] Payment Status Page
- [ ] Top-Up History

## Wallet Admin
- [ ] Admin Wallet View
- [ ] Manual Top-Up
- [ ] Deduct
- [ ] Refund
- [ ] Freeze / Unfreeze Wallet
- [ ] Provision Missing Wallets

---

# 🔵 Phase 3: Devices + NFC Advanced

## Devices
- [ ] Device List
- [ ] Register Device
- [ ] Device Details
- [ ] Activate / Deactivate
- [ ] Rotate Secret
- [ ] Device Status (Heartbeat)

## Device Events
- [ ] Device Events List
- [ ] Device Event Details

## NFC Advanced
- [ ] Student Card History
- [ ] Tag History
- [ ] Full Usage Timeline Filters
- [ ] Scan Snapshot Viewer

---

# 🟣 Phase 4: Gate Attendance

- [ ] Gate Attendance Dashboard
- [ ] Pending NFC Scans
- [ ] Process Pending Scans
- [ ] Failed Scan Review
- [ ] Attendance Records

---

# 🟠 Phase 5: Cafeteria Admin

- [ ] Manage Items (CRUD)
- [ ] Order History
- [ ] Order Details
- [ ] Refund Order
- [ ] Failed Orders

---

# 🟤 Phase 6: Ledger & Finance

## Ledger
- [ ] Chart of Accounts
- [ ] Seed Default Accounts
- [ ] Journal List
- [ ] Journal Details
- [ ] Postings View

## Reports
- [ ] Student Ledger Statement
- [ ] Trial Balance
- [ ] Reconciliation Summary
- [ ] Backfill Dry Run
- [ ] Backfill Apply

---

# 🧑‍🎓 Student Profile Integration

- [ ] Show Wallet Balance
- [ ] Show Wallet Transactions
- [ ] Show NFC Card
- [ ] Show Card Usage
- [ ] Show Cafeteria Orders
- [ ] Show Gate Attendance

---

# 🧭 Navigation Plan

## Admin
- [ ] Devices
- [ ] NFC
- [ ] Wallet
- [ ] Cafeteria
- [ ] Ledger

## Parent
- [ ] Children
- [ ] Wallet
- [ ] Payments

## Cafeteria Worker
- [ ] POS Only

## IT
- [ ] Devices
- [ ] Device Events

---

# ⚙️ API Hooks (Plan)

## Devices
- [ ] useDevices()
- [ ] useDevice(id)
- [ ] useDeviceEvents()

## NFC
- [ ] useNfcTags()
- [ ] useStudentCard()
- [ ] useCardHistory()
- [ ] useCardUsage()

## Wallet
- [ ] useWallet(studentId)
- [ ] useWalletTransactions()

## Wallet Funding
- [ ] useTopUpIntents()
- [ ] useCreateTopUp()
- [ ] usePaymentStatus()

## Cafeteria
- [ ] useItems()
- [ ] useCheckout()
- [ ] useOrders()

## Ledger
- [ ] useAccounts()
- [ ] useJournals()
- [ ] useTrialBalance()

---

# 🎨 UX Rules

- [ ] Loading Skeletons everywhere
- [ ] Empty States لكل شاشة
- [ ] Error Handling واضح
- [ ] Confirmation dialogs
- [ ] Audit Timeline UI
- [ ] Role-based UI
- [ ] i18n (Arabic / English)

---

# 🚫 Do NOT Build Yet

- [ ] Advanced terminal/location system
- [ ] Full accounting reports
- [ ] Inventory system
- [ ] Settlement dashboards

---

# ✅ Definition of Done

- [ ] UI مكتمل
- [ ] API مربوط
- [ ] Loading/Error/Empty states
- [ ] Permissions
- [ ] Tested manually
- [ ] No console errors

# Security Specification — MJ Golden Home's Digital Showroom

## 1. Core Data Invariants

1. **RBAC Enforcement**: Only the verified owner (`lemuelbenjamin.malate@gmail.com` or `role == 'OWNER'`) can promote or demote user roles (`ADMIN`, `STAFF`, `CUSTOMER`) or mutate `businessSettings`. Non-owner users creating their own `/users/{uid}` document may only assign `role: 'CUSTOMER'`.
2. **PII Isolation**: `/users/{uid}`, `/quotations/{id}`, `/bookings/{id}`, `/inquiries/{id}`, and `/projects/{id}` contain PII (email, phone, address). Reads are strictly limited to the document owner (`customerId == request.auth.uid` or `uid == request.auth.uid`) or authorized staff/admin/owner.
3. **Financial Isolation**: `/payments/{id}` and `/expenses/{id}` are accessible strictly to `OWNER` and `ADMIN`. `STAFF` and `CUSTOMER` roles receive `PERMISSION_DENIED`.
4. **Action-Based Quotation Decisions**: Customers may only update their own quotation when `existing().status == 'Sent'`, transitioning `status` exclusively to `'Accepted'` or `'Declined'` and modifying only `['status', 'customerDecisionNote', 'updatedAt']`. Customers cannot alter prices, line items, discounts, or totals.
5. **Double-Booking Prevention**: Confirmed appointments write a lock document at `/bookedSlots/{date_time}` containing zero PII so public availability checks never read `/bookings`.
6. **Temporal & Volumetric Integrity**: Every string field enforces strict `.size()` bounds; every array enforces `.size() <= MAX`; every `createdAt` / `updatedAt` uses `request.time`; document IDs match `^[a-zA-Z0-9_-]+$` up to 128 chars.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Promotion to OWNER**: `POST /users/{uid}` with `{ role: "OWNER" }` by a regular signed-in customer → `PERMISSION_DENIED`.
2. **Role Escalation via Update**: `PATCH /users/{uid}` changing `role` from `"CUSTOMER"` to `"ADMIN"` → `PERMISSION_DENIED`.
3. **Ghost Field Injection (Shadow Update)**: `PATCH /users/{uid}` adding `{ isVerifiedAdmin: true }` → `PERMISSION_DENIED`.
4. **Cross-Customer PII Read**: `GET /quotations/{otherCustomerQuoteId}` as a different authenticated customer → `PERMISSION_DENIED`.
5. **Unauthenticated Inquiry Enumeration**: `LIST /inquiries` without staff/admin role → `PERMISSION_DENIED`.
6. **Customer Price Tampering on Quotation**: `PATCH /quotations/{ownId}` modifying `totalAmount: 1` while accepting → `PERMISSION_DENIED`.
7. **State Shortcutting on Quotation**: Customer updating quotation from `status: "Pending"` directly to `"Accepted"` before admin sends it → `PERMISSION_DENIED`.
8. **Staff Reading Financial Payments**: `GET /payments/{id}` as role `STAFF` → `PERMISSION_DENIED`.
9. **Unauthorized Product Creation**: `POST /products/{id}` as role `CUSTOMER` or `STAFF` → `PERMISSION_DENIED`.
10. **ID Poisoning**: `POST /inquiries/{1500-char-id}` with invalid characters or >128 length → `PERMISSION_DENIED`.
11. **Oversized Payload (Denial of Wallet)**: `POST /inquiries/{id}` with 100KB `message` string → `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: `POST /quotations/{id}` with backdated `createdAt` not matching `request.time` → `PERMISSION_DENIED`.

# Test case document template

The designer writes this structure to `test_cases/<slug>.md`. Section headings and field labels may be translated to the document language (Thai or English); IDs, enum values (level / category / priority / status), file paths and code identifiers always stay in English.

Enum values:

- **Level:** `unit` · `widget` (Flutter) · `component` (Next.js) · `e2e` · `manual`
- **Category:** `happy` · `negative` · `boundary` · `edge` · `error` · `state`
- **Priority:** `P0` · `P1` · `P2`
- **Status:** `new` · `existing` · `modify`

---

```markdown
# Test Cases: <Feature name>

| | |
|---|---|
| Feature code | `ORDER` |
| Stack | flutter |
| Source | `ABC-123` · `lib/src/data/order_repository.dart` · diff `origin/develop...HEAD` |
| Language | th |
| Status | Draft |
| Approved | — |
| Created | 2026-11-28 |

## Summary

- Total: 14 (new 10 · existing 3 · modify 1)
- By level: unit 8 · widget 3 · e2e 2 · manual 1
- By priority: P0 5 · P1 6 · P2 3

## Test cases

| ID | Title | Level | Category | Priority | Status |
|---|---|---|---|---|---|
| TC-ORDER-001 | ดึงรายการ order สำเร็จ | unit | happy | P0 | new |
| TC-ORDER-002 | ... | unit | error | P1 | existing |
| TC-ORDER-003 | ... | widget | state | P1 | modify |

### TC-ORDER-001 — ดึงรายการ order สำเร็จ

- **Level / Category / Priority / Status:** unit · happy · P0 · new
- **Target:** `OrderRepository.getOrders`
- **Precondition:** API คืน 200 พร้อม order 2 รายการ
- **Steps:**
  1. เรียก `getOrders(page: 1)`
- **Expected:** คืน `Right(List<Order>)` ความยาว 2 และ map field `id`, `status` ถูกต้อง
- **Requirement:** AC-1

### TC-ORDER-002 — ...

- **Level / Category / Priority / Status:** unit · error · P1 · existing
- **Existing test:** `test/data/order_repository_test.dart` › `returns failure on 500`

### TC-ORDER-003 — ...

- **Level / Category / Priority / Status:** widget · state · P1 · modify
- **Existing test:** `test/presentation/order_page_test.dart` › `shows loading`
- **Why modify:** test เดิมเช็คแค่ว่ามี `CircularProgressIndicator` แต่ไม่เช็คว่าปุ่ม retry ถูกซ่อน ซึ่งเป็น AC-3
- **Change:** เพิ่ม assertion ว่าไม่มีปุ่ม retry ระหว่าง loading
- **Precondition / Steps / Expected:** ...

## Notes on existing tests

- Observations about existing tests that look stale or weak but were not proposed as `modify` (or "none").

## Coverage map

| Requirement / target | Cases |
|---|---|
| AC-1 แสดงรายการ order | TC-ORDER-001, TC-ORDER-004 |
| AC-2 ... | ... |
| `OrderRepository.cancelOrder` (no AC) | TC-ORDER-009 |

## Out of scope

- What is deliberately not covered, and why (e.g. "payment gateway behaviour — covered by the payment module's tests").

## Dependencies required

| Package | Type | Why |
|---|---|---|
| `mocktail` | dev | mock `OrderApi` in unit tests |

(or "none")

## Open questions

- Conflicts between requirement and code, or unclear intended behaviour (or "none").
```

Rules:

- Summary counts must match the table.
- Every case in the table has a detail block; every detail block is in the table.
- `existing` cases need only the header line and the existing test reference.
- `modify` cases need **Why modify** and **Change**.
- `manual` cases say why they can't sensibly be automated.
- Every AC (when a requirement exists) appears in the coverage map with at least one case.
- Design-only documents (from Figma, no code yet): all cases `new`, Stack `unknown`, Source says "design-only", target names come from Figma layer names and are replaced when the doc is re-aligned with code.

---

## `## Test results` section (added by the orchestrator after the run — Step 6)

Appended at the end of the approved document; it never changes the approved sections above. The HTML report (`scripts/build-report.mjs`) parses exactly these headings and tables, so keep them.

```markdown
## Test results

> ส่วนนี้เพิ่มหลังอนุมัติ เพื่อบันทึกผลการรัน test ไม่ได้เปลี่ยนเนื้อหา case ที่อนุมัติไว้ด้านบน

| | |
|---|---|
| วันที่รัน | 2026-11-28 |
| Zone | SIT (npm run dev:sit) · Harness |
| Branch | `test/offer-product-summary-cases` |
| ไฟล์ test | `__tests__/…/OfferProductSummary.test.tsx` (OPS) · `e2e/offer-product-summary.spec.ts` (E2E) |

### สรุป

- ✅ ผ่าน: 18 case ใหม่ + TC-PCARD-001 (แก้ test เดิม)
- ⏭️ skip เพราะเจอ bug: 1 (TC-PCARD-045)
- Regression `npx jest __tests__/components/best-offer`: 40 suites ผ่าน · 340 tests ผ่าน · 1 skipped · 0 failed

### ผลราย case (ไม่รวม existing)

| ID | Level | ผล | ตำแหน่ง test |
|---|---|---|---|
| TC-PCARD-003 | component | ✅ pass | OPS › TC-PCARD-003 |
| TC-PCARD-045 | component | ⏭️ skip (bug) | OPS › TC-PCARD-045 |
| TC-PCARD-037 | e2e | ❌ fail (SIT) | E2E › TC-PCARD-037 |
| TC-PCARD-060 | e2e | 📝 e2e-pending | E2E › TC-PCARD-060 |
| TC-PCARD-039 | manual | 📝 manual | — |

Existing (ผ่านใน regression run): TC-PCARD-002, 005, …

### Bug ที่พบ

- **TC-PCARD-045** (Q23) — `components/…/OfferProductSummary.tsx`
  - Expected: …
  - Actual: …
  - Reproduce: …

(or `- ไม่มี`)

### E2E (ที่ยังไม่ได้รัน หรือผลตาม zone)

One paragraph: which e2e cases didn't run in which zone and why (or remove the heading).

### Coverage (line)

| ไฟล์ | Lines |
|---|---|
| `components/…/OfferProductSummary.tsx` | 98.7% |
```

Result words the report understands: `pass`/`ผ่าน`, `fail`/`ไม่ผ่าน`/`✗`/`❌`, `skip`, `e2e`(-pending), `manual`. Cases not in the table but with status `existing` show as "มี test เดิม".

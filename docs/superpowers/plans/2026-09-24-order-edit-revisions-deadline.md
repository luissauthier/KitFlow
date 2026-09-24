# Order edit, free revisions & deadline badge — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) or subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Free revision counting (no quota UX), editable order fields with auto price recalc, hide deadline badge when status is `entregue`.

**Architecture:** Small UI/logic changes on `OrdersPage` and `OrderDetailPage`; add `updateOrderFields` helper in `services/orders.ts` that recalculates price via existing `calculateOrderPriceForClient`. No schema migration.

**Tech Stack:** React + TypeScript, Vite, existing repositories/hooks/UI components.

## Global Constraints

- Keep `revisoesIncluidas` in the data model; do not surface quota on order detail.
- Edit UI: detail form + list pencil → `?edit=1` (no modal / no inline table edit).
- On save of qty/service/malharia: auto-recalculate price (preserve discounts, acrescimos, extras).
- Deadline badge hidden only when `status === 'entregue'` on orders list.

---

### Task 1: Hide deadline badge when entregue + pencil on list

**Files:**
- Modify: `src/features/orders/OrdersPage.tsx`

- [x] **Step 1:** Change prazo badge condition to `order.prazo && order.status !== 'entregue'`.
- [x] **Step 2:** Import `Pencil` from lucide-react; add ghost button before Eye that navigates to `/orders/${order.id}?edit=1`.
- [x] **Step 3:** Manually verify: delivered order with near prazo shows no badge; pencil opens detail.

---

### Task 2: Free revisions UX on detail

**Files:**
- Modify: `src/features/orders/OrderDetailPage.tsx`

- [x] **Step 1:** Badge → `N revisões` with tone `brand` always.
- [x] **Step 2:** On create revision: history without `X/Y`; only success toast (remove excedidas / limite toasts).
- [x] **Step 3:** Confirm delete description without `X/Y` counter text.

---

### Task 3: `updateOrderFields` service helper

**Files:**
- Modify: `src/services/orders.ts`
- Modify: `src/services/index.ts` (re-export)

- [x] **Step 1:** Add `updateOrderFields` + `OrderEditableFields`.
- [x] **Step 2:** Export from `src/services/index.ts`.

---

### Task 4: Edit mode on OrderDetailPage

**Files:**
- Modify: `src/features/orders/OrderDetailPage.tsx`

- [x] **Step 1:** `useSearchParams` — `?edit=1` opens edit mode.
- [x] **Step 2:** Load malharias, teams, services; draft from order.
- [x] **Step 3:** Edit form + Salvar / Cancelar; header **Editar**.
- [x] **Step 4:** Save via `updateOrderFields` + history `updated`.
- [x] **Step 5:** Malharia change clears invalid time.

---

### Task 5: Verify

- [x] Run `npm run build` — passed.

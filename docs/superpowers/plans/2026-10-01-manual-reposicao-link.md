# Manual reposição link — Implementation Plan

> Executed inline 2026-10-03.

**Goal:** Allow setting/clearing `pedidoOriginalId` on create and edit with autocomplete picker and Nova reposição-style suggestions.

## Tasks

- [x] `OrderOriginalPicker` component
- [x] `buildReposicaoSuggestions` + `pedidoOriginalId` in `updateOrderFields`
- [x] Clear link via IndexedDB delete / HTTP `null`
- [x] Wire `NewOrderPage` (+ draft field)
- [x] Wire `OrderDetailPage` edit form + history summary
- [x] Build verify

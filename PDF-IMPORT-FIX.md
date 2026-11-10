# November statement extraction fix

Verified November 9, 2026 against the original `VibeLab_Sample_Bank_Statement_Nov_2026.pdf` from the project's Mario Project folder. The regression fixture is a byte-for-byte copy of that fictional statement, not a replacement generated with easier column spacing.

## Cause

PDF.js and `extractPdf` correctly retained the text and horizontal positions. The failure was in `statement.mjs`:

- `columnFor` assumed that the halfway point between adjacent header labels was the column boundary. This PDF left-aligns `Withdrawals ($)`, `Deposits ($)` and `Balance ($)` while right-aligning the numbers farther across their cells. On the normalized 1,000-unit page, the debit boundary was about **616.93**, but debit values ended at **624.18**. The credit boundary was about **756.36**, but credits ended at **774.51**. All ten transaction values crossed those artificial boundaries and were rejected, leaving amount and direction blank.
- The explicitly labelled **$1,000.00 opening balance** sits above the table in a single text item. The old parser required a mapped Balance column to retain it and reset reconciliation at the header. It could not check the first deposit.
- Reconciliation only checked an already-selected amount. It could not resolve the column-boundary failure. Payroll categorization depends on a supported income direction, so the unresolved payroll row also missed Salary.

## Fix

The parser considers both label-gap boundaries and boundaries at the next header's start. The latter accommodates left-aligned headings with right-aligned values. It accepts that interpretation only when:

1. Header and monetary text extents are reliable, and every monetary token maps to an appropriate column.
2. Exactly one nonzero transaction value and one running balance are present.
3. The printed transaction amount exactly equals the adjacent running-balance change, in integer cents.
4. Debit/credit direction and explicit signs agree with that change, dates support forward reconciliation, and only one transaction interpretation survives.

A separately labelled opening balance is retained across the table header for reconciliation, without creating a transaction. In an unsigned Amount column, an exact balance change can establish direction. Descriptions still only suggest categories; PAYROLL DEPOSIT becomes Salary after its credit direction is established.

Missing printed transaction values are never filled using a balance delta. No rule chooses the smaller monetary value. Discrepancies, conflicting signs, possible debit reversals and unresolved interpretations continue to require manual verification. The existing final review checkbox remains mandatory.

## Original PDF results

| Date | Description | Type | Amount | Running balance | Category |
| --- | --- | --- | ---: | ---: | --- |
| 2026-11-01 | PAYROLL DEPOSIT | Income | $2,000.00 | $3,000.00 | Salary |
| 2026-11-02 | MONTHLY RENT | Expense | $800.00 | $2,200.00 | Housing |
| 2026-11-04 | GROCERY MARKET | Expense | $85.50 | $2,114.50 | Groceries |
| 2026-11-06 | CITY TRANSIT PASS | Expense | $42.00 | $2,072.50 | Transport |
| 2026-11-09 | COFFEE SHOP | Expense | $12.75 | $2,059.75 | Dining |
| 2026-11-12 | FREELANCE PAYMENT | Income | $250.00 | $2,309.75 | Freelance Income |
| 2026-11-15 | ONLINE SHOPPING | Expense | $65.25 | $2,244.50 | Shopping |
| 2026-11-18 | RESTAURANT DINNER | Expense | $38.40 | $2,206.10 | Dining |
| 2026-11-21 | GROCERY MARKET | Expense | $54.10 | $2,152.00 | Groceries |
| 2026-11-25 | MOBILE PHONE BILL | Expense | $45.00 | $2,107.00 | Utilities |

**10 transactions, $2,250.00 income, $1,143.00 expenses, 0 unresolved rows.** Every transaction reconciles, including the first. Opening/closing balances and deposit/withdrawal totals are excluded. $1,000.00 + $2,250.00 − $1,143.00 = $2,107.00.

## Verification

- **51 automated tests passed**: all original 43 plus eight regression cases covering the exact captured PDF geometry, missing opening balances, one-cent discrepancies, malformed opening values, amounts larger than or equal to balances, unsigned amounts with direction established by reconciliation, missing/conflicting values, and reconciliation boundaries.
- **New original-PDF Chrome suite passed**: real PDF.js extraction equals the captured geometry; all ten review rows and saved records exactly match the expected dates/descriptions/amounts/types/categories; totals are correct; final confirmation is enforced; all ten duplicate occurrences are skipped on reimport.
- **Both existing Chrome suites passed**: financial calculations and editing, budget warnings, savings, one-time rewards, theme purchase/switching, persistence, setup, responsive layouts, existing PDF formats and manual-verification safeguards. No browser JavaScript errors were observed in any of the three suites.
- Static build and parser syntax check passed. The PDF fixture matches the original file byte-for-byte.

Production logic changes are confined to `statement.mjs` and its built copy. The PDF reader, financial rules, saved-state format, storage integration, theme code and rewards code are unchanged. Tests use isolated synthetic browser profiles. They confirm that importing appends the ten expected transactions while preserving all existing transactions, budgets, goals, settings, themes and reward history.

To repeat verification with Mario's Budget running at http://localhost:8000:

```sh
.tools/node-v24.11.0-darwin-arm64/bin/node --test tests/core.test.mjs tests/storage.test.mjs tests/statement.test.mjs
.tools/node-v24.11.0-darwin-arm64/bin/node tests/november-import.browser.mjs
.tools/node-v24.11.0-darwin-arm64/bin/node tests/browser.test.mjs
.tools/node-v24.11.0-darwin-arm64/bin/node tests/worlds-import.browser.mjs
.tools/node-v24.11.0-darwin-arm64/bin/node build.mjs
```

The original fixture and captured positions are under `tests/fixtures/`. The latest browser extraction and review screenshot are under `test-results/november-import/`.

## Remaining limits

- Recovery of this shifted-heading layout requires a valid opening or preceding running balance. Without one, the first affected row remains unresolved; later rows can still reconcile independently.
- Reconciliation does not bridge page changes, unknown/decreasing dates or intervening unidentified monetary lines. New pages still require reliable headings. Wrapped headers, merged full-line text items and multi-line amounts can require manual entry.
- Credit-card conventions, currency conflicts and genuinely inconsistent statements still require verification. No OCR or automatic password unlocking is provided.
- These results verify this exact ten-transaction PDF and the existing regression fixtures, not every bank's statement format. Live Supabase and hosting verification remain outside this local parser fix.

Refresh Mario's Budget, reopen **Transactions → Import PDF statement**, and select the original file again to use the corrected parser. An already-open import review must be reopened after refreshing.

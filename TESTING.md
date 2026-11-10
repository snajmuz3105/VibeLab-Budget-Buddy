# Presentation and acceptance checks

Use sample data. The demo always seeds relative to the current month. Browser automation uses November 2, 2026, for repeatable results.

## Assignment grocery scenario

1. Open a fresh demo before beginning setup.
2. Confirm income $2,000, expenses $500, monthly remaining $1,500, and 50 virtual coins.
3. Confirm the grocery limit is $300 with $100 spent.
4. Add an expense: **$40**, **Groceries**, today's date, **Grocery test**.
5. Expect expenses **$540**, remaining **$1,460**, grocery spending **$140**, grocery remaining **$160**, and **50 coins**.
6. Open Transactions and verify the new entry.

The demo also contains previous-month records and savings allocations so you can demonstrate comparisons and goals. These are excluded from the current month's income and expense totals.

## Changes throughout the month

- Set the grocery limit to $150: $140 spent should show a near-budget warning.
- Edit the $40 transaction to $160: total grocery spending becomes $260, so the $150 limit is exceeded by $110.
- Delete that transaction: income stays unchanged and expenses/budget spending decrease.
- Switch months. Transactions and category limits should follow the month picker.
- Try empty amounts, zero, negative values and more than two decimal places: reject them.

## Savings and coins

- Create a $50 savings goal and contribute $50 from available money.
- Expenses must remain unchanged, available cash must decrease by $50, and the goal must show complete.
- Expect 100 new coins once. Reload; no additional coins should appear.
- Raise the same goal target to $100 and add another $50. It must not award a second completion reward.
- Buy Underwater World for 50 coins. Check the theme changes, coins decrease by 50, and money totals stay unchanged.
- Switch to Mushroom Kingdom and back to the purchased theme without spending more coins.
- Add a previous-month category budget with actual spending within its limit. It earns 25 coins once; the current month earns none until it closes.

## PDF import

- Use a text-based PDF. Review detected rows against the statement.
- Test both numeric date orders, a missing-year statement, and a line with a running balance.
- On a multi-amount line with reliable column positions, use only the debit/credit or amount column. If positions are uncertain, leave the amount unresolved and require verification. Never choose the smaller value.
- Confirm no records are added before the final review checkbox and import action. Flagged rows also require their own verification check. Confirm that changing a financial field revokes both checks. Compare the previewed count and totals with the statement.
- Import the same rows again: previously recorded occurrences should be skipped. Two identical purchases on separate rows in the first statement must remain separate.
- Test a scanned, invalid, or password-protected PDF: explain the problem and keep existing data intact.
- Add a missing review row, correct its fields, and import it.

## Setup, persistence and layout

- Starting setup clears all demo records, rewards and purchased themes.
- Complete name/currency, first budget and optional savings goal.
- Refresh: your data and settings should persist.
- Hide an individual financial figure, hide a dashboard section, and move another up. Refresh and verify the layout persists.
- Ask “How much do I have left this month?” in Help & setup.
- Test at a narrow phone width; navigation and forms should remain usable.
- Open two tabs, edit one, then attempt an edit in the older tab. It must require a reload rather than silently overwrite new data.
- Complete the live Supabase checks in SETUP.md after creating the project.

## Automated checks

- `tests/core.test.mjs`: exact money calculations, calendar boundaries, the assignment scenario, savings accounting, one-time milestones, PDF parsing ambiguities, and state validation.
- `tests/browser.test.mjs`: real Chrome user journeys, real PDF.js extraction from a synthetic PDF, invalid/duplicate import handling, persistent theme selection, demo reset, contextual help, customization and phone-width overflow.
- Live Supabase and Vercel deployment are pending your account/project setup; local tests do not substitute for those checks.

## Verification completed November 2, 2026

- All 20 calculation and storage tests passed.
- Chrome browser checks passed for the assignment grocery example; transaction editing/deletion; near/over-budget warnings; goal contributions; one-time rewards; theme purchase and persistence; individual dashboard figure visibility and section ordering; built-in help; and first-time setup reset.
- PDF.js read a generated, valid text PDF. Reviewed import, repeated-import protection, invalid-file handling, and importing a previous-month statement during current-month setup passed.
- All five primary views fit a 390-pixel phone viewport without horizontal page overflow. Desktop and phone screenshots were visually inspected. No browser JavaScript errors were observed.
- The Vercel static build completed. Cloud protocol tests used simulated responses; the actual Supabase schema, row policies, and cloud deployment still require your project setup and live verification.

## Verification completed November 5, 2026

- All **43** core, storage and statement-parsing tests passed, including the original 20 checks.
- The existing Chrome suite passed for transactions, budget warnings, savings, coins, persistence, setup, PDF import, help, and customization.
- The new Chrome suite passed for all four world previews and purchases, switching without additional coin charges, legacy saved-state compatibility, financial/reward history preservation, responsive layouts across all five main views, and readable key text/form contrast.
- World animations were checked with motion enabled and disabled by the reduced-motion preference. All four desktop/phone world screenshots were inspected; the reward callout palette and illustration fitting were corrected during review.
- Real PDF.js extraction from synthetic positioned PDF cells produced the expected eight transactions, **$1,525.00 income**, and **$209.75 expenses**, excluding balances and summaries. Reimport protection retained the two legitimate $3.50 purchases while preventing a repeated import.
- Additional browser checks passed for ambiguous dates, preserved manual edits when applying date settings, per-row verification gates, reconciliation mismatches, confirmation invalidation, signed refunds, and exact-cent manual entry without silently rounding invalid drafts.
- No browser JavaScript errors were observed in either passing browser suite. The static build completed successfully.
- Original financial calculation and reward functions were compared with the pre-update files and are unchanged. Config, database schema and storage integration files were not modified. Tests ran only in isolated synthetic browser profiles.

Run the complete suites with the local runtime:

```sh
.tools/node-v24.11.0-darwin-arm64/bin/node --test tests/core.test.mjs tests/storage.test.mjs tests/statement.test.mjs
.tools/node-v24.11.0-darwin-arm64/bin/node tests/browser.test.mjs
.tools/node-v24.11.0-darwin-arm64/bin/node tests/worlds-import.browser.mjs
```

The browser scripts expect Mario's Budget at http://localhost:8000. Screenshots are in `test-results/worlds/`. See IMPROVEMENTS.md for the synthetic PDF workflow and parser limitations.

## Verification completed November 9, 2026

- All **51** core/storage/parser tests passed, including eight new regression cases for the reported column-boundary problem and its safety constraints.
- `tests/november-import.browser.mjs` passed against a byte-for-byte copy of the original `VibeLab_Sample_Bank_Statement_Nov_2026.pdf`. Real PDF.js extraction matched the captured geometry. All **10** transactions had the expected dates, descriptions, amounts, types and categories, with no unnecessary row flags. Payroll was **$2,000.00 income / Salary**.
- Income **$2,250.00**, expenses **$1,143.00**, and closing balance **$2,107.00** reconciled against opening **$1,000.00**. Opening/closing balances and summary totals were not imported. Final confirmation remained mandatory; reimport skipped all ten records.
- Existing records and all other saved state were preserved; reload retained the exact appended transactions. Both existing Chrome suites also passed, including themes, rewards and manual verification. No browser JavaScript errors occurred in the three suites.
- The static build and parser syntax check passed. Only `statement.mjs` changed production logic; `pdf.mjs`, financial rules, storage and theme/reward code were not modified.

Run the additional browser regression with the server running:

```sh
.tools/node-v24.11.0-darwin-arm64/bin/node tests/november-import.browser.mjs
```

See [PDF-IMPORT-FIX.md](PDF-IMPORT-FIX.md) for the root cause, all ten expected records, reproduction commands and remaining limitations. The original PDF and captured extraction are in `tests/fixtures/`; browser evidence is in `test-results/november-import/`.

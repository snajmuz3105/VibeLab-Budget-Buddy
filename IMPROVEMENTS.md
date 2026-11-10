# Mario's Budget world and statement improvements

Updated November 5, 2026. This extends the existing application and its saved-data format.

## Preview the worlds

Open **Start VibeLab.command**, or refresh your already-running page at http://localhost:8000. In **Theme shop**, choose **Preview world** to inspect any world without spending coins or changing the equipped theme.

- **Mushroom Kingdom:** blue sky, clouds, hills, pipes, coins, question blocks, mushrooms and Mario; grassy card framing and navigation.
- **Underwater World:** deep water, light beams, coral, seaweed, fish, a squid and bubbles; curved water-inspired surfaces and rippled progress bars.
- **Desert Land:** sun, pyramids, dunes, cactus scenery and a Pokey; layered sandstone cards and geometric borders.
- **Bowser’s Castle:** fortress masonry, torchlight, Bowser, lava and embers; dark stone cards with readable light text and warm progress indicators.

Prices remain 0, 50, 100 and 150 virtual coins. Locked, purchased and equipped states are labelled. Unlocking equips a world immediately and briefly highlights the coin counter; switching to a purchased world is free. Animations respect both the app's motion setting and the operating system's reduced-motion preference.

## Try the PDF importer

1. Open **Transactions → Import PDF statement**.
2. Use the synthetic statement download in that dialog, or choose `samples/canadian-bank-statement.pdf` from this folder.
3. Verify the eight proposed transactions and their categories. Opening/closing balances and totals should be absent.
4. The four example expenses are **$65.25**, **$38.40**, **$54.10** and **$45.00**. Their running balances are excluded.
5. The complete sample has **$1,525.00 income** and **$209.75 expenses**. Its two $3.50 transit purchases are both retained.
6. Check the final confirmation, then import. Select November 2026 to see those transactions in the dashboard.
7. Try the same file again. All eight recorded occurrences should be skipped.

The sample is deliberately synthetic and does not represent your account. Its dates are November 2026.

## What makes an amount eligible

PDF text items retain their page and horizontal positions. Recognized headings define debit, credit, amount and balance columns. Only a value that fits clearly inside a transaction column can be automatically selected when a balance column is present. Columns with conflicting values, uncertain boundaries or missing transaction amounts stay unresolved. The importer does not choose the smaller value and never fills a missing amount from a balance.

Explicit cash-flow signs or debit/credit columns determine income versus expense. Descriptions suggest categories only. Negative values in separate debit columns can mean reversals, so their direction requires confirmation. Exact running-balance reconciliation can also establish direction for a printed unsigned Amount value and resolve left-aligned headings with right-aligned numbers. A labelled opening balance above the table is retained for that check without being imported. A mismatch raises a verification requirement and never changes an amount to force reconciliation. See [the November 9 parser fix](PDF-IMPORT-FIX.md) for the original ten-transaction PDF regression and current results.

Ambiguous numeric dates need a confirmed day/month order. Missing years or two-digit years need reliable statement context or a full year supplied by the user. Unrecognised category descriptions fall back to Other. Existing category spelling is reused.

Highlighted rows must be corrected and individually checked, or excluded. The final totals exclude unresolved rows and include only the records that would actually be added after duplicate checks. No records are saved if any selected row remains unresolved. Editing a verified row clears its verification, and edits invalidate final confirmation. Money inputs are validated as exact cents; an invalid draft is never rounded into a valid amount.

## Limits

- Selectable-text PDFs only; no OCR or password unlocking.
- Clear same-line column headers are supported. Wrapped headers, merged cells, shifted columns, multi-line transaction amounts or other unusual layouts may require manual correction or entry. A new page needs trustworthy headings before multiple values can be auto-classified.
- Credit-card/balance-owing layouts and mismatched or mixed currencies require explicit verification. No currency conversion is performed.
- Extraction cannot prove that every transaction on a statement was detected. Compare the review with the original statement and use Add missing row when needed.
- Without bank transaction IDs, identical records across different statements can be ambiguous. The default compares occurrence counts. Use the explicit matching-purchases override only for additional separate transactions.
- Supabase setup and live verification remain as documented in SETUP.md; this update does not alter the connection configuration or database schema.

## Files

- `scene.mjs`, `worlds.css`, `index.html`: four original SVG worlds, full application styling and preview presentation.
- `pdf.mjs`, new `statement.mjs`: preserved PDF geometry and conservative extraction.
- `app.mjs`: theme previews, unlock feedback, editable review warnings, verification gates and live import totals.
- `core.mjs`: existing financial rules retained; parser compatibility export and occurrence-based duplicate planning added.
- `build.mjs`, `package.json`: package the new assets/sample and run parser regression tests.
- `tests/statement.test.mjs`, `tests/worlds-import.browser.mjs`, `tests/fixtures/statements.mjs`: synthetic regression fixtures and automated checks.
- `README.md`, `TESTING.md`, this file: updated instructions and limitations.

Existing saved data needs no migration or reset. Browser tests use isolated temporary profiles with synthetic records, never the user's normal browser profile.

## Verification result

All **43 automated core/storage/parser tests**, the **existing Chrome regression suite**, the **new world/PDF Chrome suite**, and the **static build** passed. No unresolved test failures or browser JavaScript errors remain. See TESTING.md for the coverage and commands. Live Supabase/Vercel testing remains dependent on your account setup, unchanged from the previous version.

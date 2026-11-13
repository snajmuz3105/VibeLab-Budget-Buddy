# Mario's Budget

Mario's Budget is a Mario-inspired budgeting dashboard for the ACCT 4500 group project. It includes transactions, monthly category budgets, savings and occasion goals, month comparisons, virtual rewards, a theme shop, a setup walkthrough, and PDF statement review.

## Open the website on this Mac

1. In Finder, press **Command + Shift + G**.
2. Enter `/Users/sakib/vibelab`.
3. Double-click **Start VibeLab.command**.
4. Keep the Terminal window open while using the page. Your browser opens at **http://localhost:8000**.
5. Click **Explore the demo** to experiment, or **Start my adventure** to clear the sample data and enter your own.

If macOS blocks the launcher, open Terminal and run:

```sh
cd /Users/sakib/vibelab
.tools/node-v24.11.0-darwin-arm64/bin/node serve.cjs --open
```

Press **Control + C** in Terminal when you are finished. Opening `index.html` directly is no longer enough: the PDF reader and JavaScript modules need the local server. Use the same `localhost:8000` address and browser each time to retain access to the same saved budget.

A local Node.js runtime has been downloaded into the ignored `.tools` folder for this Mac. On another computer, install Node.js 22 or newer, then run `npm run dev` in this folder. The application has no npm production dependencies.

## Getting started

- **Transactions:** enter income and spending, or import a PDF statement. Each record can be edited or deleted.
- **Budgets:** select a month and create category limits. Warnings appear at 80%, 100%, and over budget. You can adjust limits throughout the month.
- **Savings & occasions:** create a goal, optionally choose an occasion and date, then allocate money to it. Removing a contribution makes that money available again.
- **Theme shop:** preview four illustrated Mario worlds for free. Unlock worlds with earned coins, then switch between purchased worlds without paying again. Each world changes the scenery, navigation, cards, tables, forms and subtle environmental animation.
- **Customize dashboard:** choose individual financial figures, hide sections, or use arrows to rearrange them.
- **Help & setup:** ask the built-in guide about your recorded figures and app features, change your name, or disable animation.

All currencies are single-currency ledgers; amounts are never automatically converted. Choose the currency before entering money.

## PDF import

Use **Transactions → Import PDF statement**. Files are read locally using Mozilla PDF.js; the PDF and its raw extracted text are not stored in Supabase.

The importer supports **text-based PDFs**, up to 20 MB / 100 pages. It recognizes common date formats and proposes rows; it is not a bank-specific reconciliation system. Every import requires review. Choose the date order/year, select income or expense, set categories, and verify amounts against the original statement. The reader keeps PDF column positions. Clear debit/credit or signed-amount columns populate amounts and directions while excluding running balances. Category suggestions are editable. Ambiguous columns, dates, signs or reconciliation failures are highlighted and require row verification; descriptions alone never determine income versus expense. Add missed rows or deselect non-transactions. The final screen shows the transaction count and exact income/expense totals before confirmation. Changing a row clears its verification and the final confirmation. Duplicate counting skips records already present while retaining separate repeated purchases within a statement.

Try the included synthetic statement at `samples/canadian-bank-statement.pdf`: it contains eight transactions, $1,525.00 income and $209.75 expenses, including two separate $3.50 transit purchases. In the app, Transactions → Import PDF statement includes a download link. See [IMPROVEMENTS.md](IMPROVEMENTS.md) for the new workflow and test results.

The original `VibeLab_Sample_Bank_Statement_Nov_2026.pdf` is also verified: all ten transactions populate automatically, with $2,250.00 income and $1,143.00 expenses. Left-aligned headings with right-aligned amounts are resolved using their actual positions and exact running-balance reconciliation. A labelled opening balance supports that check without becoming a transaction. See [PDF-IMPORT-FIX.md](PDF-IMPORT-FIX.md) for the cause, complete expected results and remaining limits.

Unlabelled or shifted columns, missing/ambiguous dates and unfamiliar credit-card conventions may need manual correction. Two-digit years require a matching full-year context. The reader never guesses the smaller of two values and never uses a balance to fill a missing transaction amount. Scanned/image-only PDFs do not have OCR support in this version. Password-protected PDFs must be unlocked on your device first. No assumption is made that all rows were detected. The app does not infer an opening account balance from a statement; if needed, record it explicitly as income in the period before your first tracked month, with the description “Opening balance”. This keeps it out of your first month's income comparison.

## How the numbers work

Amounts are stored as whole cents. The display divides them by 100.

- **Monthly income/expenses:** transactions whose date is in the selected month.
- **Monthly remaining:** income minus expenses, before savings allocations.
- **Saved this month:** contributions dated in the selected month.
- **Available to allocate today:** all recorded income minus expenses through today, minus savings allocations through today.
- **Goals:** show all-time contributions, even when a different month is selected.
- **Comparison:** selected month's recorded totals against the previous calendar month. A partial current month is labelled as potentially incomplete.
- **Coins:** 100 once per completed goal; 25 once per category/month after that month ends with nonzero recorded spending at or below its limit. Rewards are retained after later edits, and a previously rewarded milestone cannot pay again. Themes cost 0, 50, 100, or 150 coins. Coins never change money totals.

The 50 starting coins belong only to the demo. Setup clears all demo records, purchases, rewards, and display preferences.

## Saving and Supabase

The app initially saves in your browser. This works immediately, but clearing browser data removes that copy. It does not sync across devices.

The Supabase connector and owner-only database schema are included. **A Supabase project has not been created or connected.** Follow [SETUP.md](SETUP.md) to create one, run the SQL, and add the public connection details in `config.js`. Then the app can sync private, versioned budget snapshots. Login remains a later feature; the presentation build uses anonymous authenticated sessions.

## What the files do

| File | Purpose |
| --- | --- |
| `index.html` | Main page shell and navigation |
| `style.css`, `worlds.css` | Base layout, immersive world surfaces, responsive styling and accessible animation |
| `app.mjs` | Screens, forms, walkthrough and interactions |
| `core.mjs` | Existing money calculations, validation, milestones and duplicate-count planning |
| `statement.mjs` | Conservative column-aware statement parsing, date/sign checks and category suggestions |
| `pdf.mjs` | Local PDF text extraction |
| `storage.mjs` | Browser persistence and optional Supabase REST connection |
| `scene.mjs` | Original Mario-inspired SVG background illustration |
| `config.js` | Supabase project URL and publishable key; initially blank |
| `supabase/schema.sql` | Database table, owner-only policies, save function and reporting views |
| `serve.cjs` | Local preview server |
| `build.mjs`, `vercel.json` | Vercel-ready static build configuration |
| `tests/` | Calculation, browser and storage checks |
| `TESTING.md` | Manual presentation/test script |

The contextual question box is a built-in guide, not a connected generative-AI financial adviser. No bank linking, payment processing, external AI API, login page, or other Nintendo franchise is included.

## Development checks

```sh
npm test
npm run build
```

On this Mac, without adding Node to your system path:

```sh
.tools/node-v24.11.0-darwin-arm64/bin/node --test tests/core.test.mjs tests/storage.test.mjs tests/statement.test.mjs
.tools/node-v24.11.0-darwin-arm64/bin/node build.mjs
```

Browser checks use the local Playwright installation in `.tools/qa` and your installed Google Chrome:

```sh
.tools/node-v24.11.0-darwin-arm64/bin/node tests/browser.test.mjs
.tools/node-v24.11.0-darwin-arm64/bin/node tests/worlds-import.browser.mjs
```

Start the local server first. Test screenshots and the synthetic statement PDF are saved in ignored `test-results/`. Automated browser tests use separate temporary browser profiles; they do not modify your normal browser data.

## Credits

This is an unofficial educational project, not affiliated with Nintendo. Mario character/world names belong to their respective owners. The decorative SVG artwork is original code, not movie stills or downloaded game assets. PDF.js 6.5.438 is distributed under Apache-2.0; its license is included in `vendor/pdfjs/LICENSE`.

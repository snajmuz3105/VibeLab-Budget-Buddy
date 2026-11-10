# Connecting Mario's Budget to Supabase and Vercel

The local app is ready to test. These steps connect the accounts you selected. You do not need to paste passwords or secret keys into chat.

## 1. Create your Supabase project

1. Visit https://supabase.com/dashboard and create your account.
2. Create a new project named **VibeLab** in your organization.
3. Choose a region appropriate for your project, and save the database password privately.
4. Wait for the project to finish provisioning.

## 2. Create the database

1. Open your project's **SQL Editor**.
2. Open `supabase/schema.sql` from this folder in a text editor.
3. Copy the entire file into a new SQL query and run it.
4. Check that the `budget_states` table and the `financial_transactions`, `category_budgets`, and `savings_goals` views exist.

Each browser user owns one versioned JSON budget snapshot. Saving the whole snapshot atomically keeps transactions, savings and rewards consistent. The reporting views expose readable individual records for your assignment demonstration. Amounts in those views are cents: `4000` means $40.00. Make changes through the app so the version number, calculations and rewards stay consistent.

The SQL enables owner-only row-level security. Requests made with only a public API key cannot read financial data. An authenticated user can only read and write their own row. The save function rejects stale versions instead of silently overwriting a newer budget. See [Supabase row-level security documentation](https://supabase.com/docs/guides/database/postgres/row-level-security).

## 3. Enable the presentation's anonymous sessions

In the project's Authentication settings, enable **Anonymous Sign-Ins**. The app creates an anonymous authenticated user automatically; no login page is shown.

Anonymous sessions are tied to the browser that created them. Clearing browser storage, losing the session, or changing devices does not provide a way to sign back into that same anonymous account. Test with sample data during the presentation. Before a public launch with personal records, add the planned permanent login/account recovery flow and anonymous-signup abuse protection. This follows [Supabase's anonymous sign-in guidance](https://supabase.com/docs/guides/auth/auth-anonymous).

This version does not implement a CAPTCHA widget. If your project requires CAPTCHA for signup, automatic anonymous signup will fail visibly until you add a compatible flow or use a controlled test project.

## 4. Connect the app

Find the **Project URL** and **publishable API key** in Supabase's project connection/API settings. A legacy `anon` key also works.

Open `config.js` and fill in these two strings:

```js
window.VIBELAB_CONFIG = {
  supabaseUrl: 'https://YOUR_PROJECT_REF.supabase.co',
  supabasePublishableKey: 'YOUR_PUBLISHABLE_KEY'
};
```

These are browser-visible connection details. **Never use `service_role`, `sb_secret_…`, a database password, or a personal access token here.**

Save the file and reload http://localhost:8000. The top bar reports connection/sync status. Demo records are not uploaded; begin your own setup to create a working budget.

The app saves changes on your device first and then syncs them. If a request fails, open **Help & setup → Storage settings** to retry. A cloud version conflict stops automatic writes. You can review the cloud version and explicitly load it; a local recovery copy of the replaced state is retained under the `vibelab.recovery.v1` browser-storage key.

## 5. Test the connection

1. Start setup, add an income of $2,000, and add a $40 grocery expense.
2. Wait for **Synced to Supabase** in the top bar.
3. Check `financial_transactions` in the Supabase Table Editor. Both transactions should appear.
4. Edit the expense to $45 in the app. Verify the view and dashboard update.
5. Reload the page in the same browser. Check your saved values remain.
6. In a different browser profile/private window, verify the other session cannot see your records. Its setup should begin with its own demo.
7. Disconnect the internet, make a change, and confirm local persistence plus a visible sync error. Reconnect and retry.

A live Supabase verification requires completing steps 1–4 above. The local tests cannot prove your new project's configuration is correct.

## 6. Git version control

Use GitHub Desktop, which is already installed on this Mac, to add this local repository. Review the changed files and make your first commit there. When ready, publish the repository to your GitHub account.

`.tools`, local test output, `.env` files, and the generated `dist` build are ignored. Bank statements are processed in browser memory, not written into this repository. Do not copy your own statements or secret keys into tracked files.

## 7. Deploy to Vercel after your tests

1. Open https://vercel.com/new and import your Git repository.
2. Use **Other** as the framework preset.
3. The included `vercel.json` sets **Build Command** to `node build.mjs` and **Output Directory** to `dist`.
4. Review the deployment settings and deploy when you are ready to share.
5. Open the deployment and repeat the checks in `TESTING.md`.

The build publishes only the website assets, not the local runtime, SQL scripts, test files or development server. Vercel's current configuration options are documented in [Configuring a build](https://vercel.com/docs/deployments/configure-a-build).

Localhost and your Vercel domain are different browser origins. Their local data and anonymous sessions are separate; deploying will not migrate the budget you tested on localhost. Use a fresh setup on the deployed domain for the presentation. Cross-device/domain account access belongs to the planned login phase.

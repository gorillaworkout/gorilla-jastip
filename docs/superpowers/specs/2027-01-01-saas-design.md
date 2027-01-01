# JastipdiGW as a SaaS: design

## Goal
Anyone can log in with Google and work out the profit of their own jastip trips. Nobody can see or change another person's data. The owner keeps every feature and can see who uses the site.

## Who gets what

| Feature | Every user | Owner (role `admin`) |
|---|---|---|
| Dashboard, Periods, Expenses, Income, Analytics | own data | own data |
| Uangkuh | own data | own data |
| AI bank statement import | no | yes |
| Settings | yes | yes |
| Departures, Jastipers, public home page | no | yes |
| China jastip | only emails on the China team | yes |
| Users (who uses the site) | no | yes |

## Decisions
1. Each account has one workspace at `workspaces/{uid}` holding `periods`, `periodItems`, `expenses` and `incomes`. The workspace id is the owner's uid in this version.
2. Firestore rules enforce the separation. The owner cannot read another person's workspace through the app.
3. Users shows name, email, join date, last active, number of periods and number of products. It never shows customers, products or amounts. Each user's own browser writes these counts, so they are an indication, not an audit.
4. The owner's existing data is copied into their workspace with one button. The original collections stay as a backup and become read-only.
5. Free during the trial. No payments, staff accounts or blocking of users.
6. The privacy policy states that the site owner runs the database and can technically access stored data.

## Order of work
1. **Separate data, open sign-up, Users page** (`plans/2027-01-01-saas-workspaces.md`).
2. **Simpler app**: one Trips page with products, expenses and income; Dashboard and Analytics combined; a currency per trip. Needs its own plan.
3. **Before public promotion**: SaaS name and landing page, export my data, delete my account, scheduled backups, billing alert. Needs its own plan.
4. **Paid plans**, after the trial.

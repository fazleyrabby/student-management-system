# Student Registry

This project is a focused Student Registry demo with four workflows: enrolment, fees and payments, assessment submissions, and marksheets. It is built with Next.js (App Router), PostgreSQL, and Prisma. The home page reads programmes from the database and switches between the Staff and Student demo views.

## Run locally

The local setup was tested with Node.js 26, npm 11, and PostgreSQL 18. Run these commands from the root of a fresh clone.

```sh
npm ci
cp .env.example .env
```

### Set up PostgreSQL

If you already have a PostgreSQL server, create an empty database with a login role that owns it, then set `DATABASE_URL` in `.env` to match your server. For a dedicated local instance on macOS, follow the steps below. They use port `55432`, which matches `.env.example`.

1. Install PostgreSQL 18 with Homebrew if needed. Initialize the database directory once per fresh clone.

   ```sh
   brew install postgresql@18
   PG_BIN="$(brew --prefix postgresql@18)/bin"
   mkdir -p .local/socket
   "$PG_BIN/initdb" -D .local/postgres --auth-local=peer --auth-host=scram-sha-256
   ```

2. Start PostgreSQL and open `psql` as the local database administrator. The setup keeps the database files in the Git-ignored `.local/postgres` directory.

   ```sh
   "$PG_BIN/pg_ctl" -D .local/postgres -l .local/postgres.log \
     -o "-h 127.0.0.1 -p 55432 -k '$PWD/.local/socket'" -w start
   "$PG_BIN/psql" -h "$PWD/.local/socket" -p 55432 -d postgres
   ```

3. At the `postgres=#` prompt, enter each command separately. After `\password registry_dev`, enter your new password twice and wait for the prompt to return before creating the database. If you already created the role, start with the password command.

   ```psql
   CREATE ROLE registry_dev LOGIN;
   \password registry_dev
   CREATE DATABASE pengroup_sms OWNER registry_dev;
   \q
   ```

4. Edit `.env` and replace `YOUR_PASSWORD` with the password you chose. Percent-encode reserved characters in the password for the URL, for example `@` as `%40`, `#` as `%23`, and `%` as `%25`. Keep the real URL in the Git-ignored `.env` file.

   ```dotenv
   DATABASE_URL="postgresql://registry_dev:YOUR_PASSWORD@127.0.0.1:55432/pengroup_sms?schema=public"
   ```

### Set up PostgreSQL on Windows or Linux

Use an installed PostgreSQL server and make sure it is running. Most installations listen on port `5432`. Use your server's actual port if it differs.

1. From the project root, run `npm ci` and copy `.env.example` to `.env` if you haven't already. In Windows PowerShell, use `Copy-Item .env.example .env`.
2. Connect to the `postgres` database as your PostgreSQL administrator. On Windows, open **SQL Shell (psql)** and use the administrator account configured during installation. On Linux, a typical package installation lets you connect with `sudo -u postgres psql -d postgres`.
3. At the `psql` prompt, enter each command separately. Enter the password twice when prompted, then wait for the prompt to return before creating the database.

   ```psql
   CREATE ROLE registry_dev LOGIN;
   \password registry_dev
   CREATE DATABASE pengroup_sms OWNER registry_dev;
   \q
   ```

4. Update `DATABASE_URL` in `.env`. Replace `YOUR_PASSWORD` with the password you set. Percent-encode any reserved URL characters in it, such as `@` as `%40`.

   ```dotenv
   DATABASE_URL="postgresql://registry_dev:YOUR_PASSWORD@127.0.0.1:5432/pengroup_sms?schema=public"
   ```

Continue with [the migration, seed, and startup commands](#migrate-seed-and-start-the-app). If you use Windows PowerShell 5.1, run the `npm` commands individually in order and stop if one fails.

### Migrate, seed, and start the app

Apply the committed migrations, generate the Prisma client, load the demo data, and start Next.js.

```sh
npm run db:deploy && npm run db:generate && npm run db:seed && npm run dev -- --hostname 127.0.0.1
```

Open [127.0.0.1:3000](http://127.0.0.1:3000) to see **Student Registry** and the seeded programmes, **Computer Science** and **Business Studies**. Press Ctrl+C in the terminal to stop Next.js.

### Troubleshoot PostgreSQL

- **Prisma can't reach the database or reports `ECONNREFUSED`.** The home page may show an error at `programme.findMany()`. Read the database message below it and check the host and port in `.env`. For the macOS instance above, run `"$PG_BIN/pg_isready" -h 127.0.0.1 -p 55432`. If it reports no response, start PostgreSQL using step 2. If `.local/postgres` is missing, initialize the instance first using step 1.
- **Prisma reports `P1000` (authentication failed).** PostgreSQL is reachable. Test the same role and database over TCP. At the password prompt, type your actual password as entered in `psql`.

  ```sh
  "$PG_BIN/psql" -h 127.0.0.1 -p 55432 -U registry_dev -d pengroup_sms -W -c 'SELECT 1;'
  ```

  If the login fails, open the administrator session from step 2 and run `\password registry_dev` on its own line. If PostgreSQL says the database does not exist, run the `CREATE DATABASE` command from step 3. Once the login test returns `1`, update `.env` with the matching password. Run `unset DATABASE_URL` in your terminal to clear any previously exported value, then retry `npm run db:deploy` and restart Next.js if it was running.

### Restart or stop the local database

In a new terminal, set `PG_BIN="$(brew --prefix postgresql@18)/bin"` again. To restart the database after a shutdown, run the `pg_ctl ... start` command from step 2. Stop it from the project directory with `"$PG_BIN/pg_ctl" -D .local/postgres -w stop`. The database records are preserved.

To update an existing database to the latest schema, run `npm run db:deploy` and `npm run db:generate`.

### Checks

```sh
npm run lint
npm run build
```

### API routes

The write workflows use Server Actions, which are the App Router equivalent of form endpoints. Three Route Handlers expose data and files over HTTP:

| Route | Access | Returns |
|---|---|---|
| `GET /api/students?q=&programme=&status=` | Staff | Roster with fee amount, paid total, outstanding balance, and overdue flag |
| `GET /api/students/:studentId/marksheet` | Staff, or the selected Student | Published results with mark and classification. Staff receive withheld marks; a Student gets `403` until publication |
| `GET /api/submissions/:id` | Staff, or the owning Student | The submitted PDF or DOCX |

Each route reads the demo role cookie and scopes student data on the server. The roster rejects a missing or non-staff role with `403`; the per-student routes return `404` for an unknown student so they do not reveal whether a record exists.

### Try the demo views

1. On the home page, choose **Staff view** to see the student list. Use **Enrol a student** to enter a fictional record. Save it and check the generated ID and status in the roster. Search by name or ID, combine the programme and status filters, or open a student's name to edit their details.
2. On a student's detail page, open the **Fees** section. If the programme has a default fee and the student has no assigned fee, choose a due date and assign it. Record a payment with an amount, date, and reference, then check the paid, outstanding, and overdue values and the payment history. A payment above the outstanding balance is rejected. The seeded data includes an overdue partial payment (**Amina Example**), a cleared fee (**Imran Example**), upcoming fees, and a student with no fee yet.
3. Use **Switch view** to return home, then choose **Student view**.
4. Select **Amina Example** and submit the form. Switch to **Imran Example** to see the profile change. Reload to confirm the browser remembers the selection.
5. In **Staff view**, open **Assessments** and create one with a title, module, and Dhaka deadline. Switch to Student view and select a demo identity to see the same assessment.
6. In Student view, open the assessment title and upload a PDF or DOCX of up to 5 MB. You can replace your file before the deadline. For an assessment with an elapsed deadline, a student's first submission is marked **Late**. Open the same assessment in Staff view to see the file and its status. The app stores the file bytes and metadata together in PostgreSQL, so PostgreSQL handles both records and file storage for the demo.
7. In **Staff view**, open a student and use the **Results** section. Enter whole-number marks from 0 to 100, then click **Save all marks** to save the changes together. Blank, ungraded rows stay ungraded. A validation error leaves every mark as it was and identifies the row to correct. The classification updates to Pass, Merit, or Distinction at 40, 60, and 70. **Publish marksheet** makes the saved results visible in Student view. Withhold a published marksheet to edit it again. The seeded data publishes Amina's and Rafi's marksheets and withholds the rest.

The role switch and student selector are for fictional local demo records. Anyone with access to the demo can pick a role and identity. The server re-checks the active role on every route, and the Student queries are scoped to the selected identity.

## Read the first page

- [app/page.tsx](app/page.tsx) runs the programme query on the server and renders its result at `/`.
- [app/layout.tsx](app/layout.tsx) supplies the HTML document and renders the current page inside its body.
- [app/globals.css](app/globals.css) loads Tailwind and the theme. [components/ui](components/ui) contains the shadcn/ui controls used by the demo.
- [lib/prisma.ts](lib/prisma.ts) creates and reuses the database client.
- [prisma/schema.prisma](prisma/schema.prisma) describes the models. [prisma/migrations](prisma/migrations) contains the SQL that creates the tables. [prisma/seed.ts](prisma/seed.ts) adds two programmes and five students, with fees and payments, three assessments, on-time and late submissions, marks covering every classification boundary, and published and withheld marksheets. It can run again without duplicating records.

With the development server running, edit the heading in `app/page.tsx` and save. The browser should show the new text. Restore **Student Registry** after the exercise. The programme label comes from the database query, so it stays the same when you edit the heading.

## AI usage

Codex reviewed the brief, drafted the staged plan, and helped implement the Next.js page, the PostgreSQL/Prisma connection, the demo role views, and the Tailwind/shadcn setup after approval. It then built:

- **Enrolment:** create form, server-generated student ID, roster search and filters, and an editable detail page.
- **Fees and payments:** fee snapshot, payment recording with exact decimal arithmetic, outstanding balance, and the overdue dashboard flag.
- **Assessment submissions:** Staff creation form, shared assessment list, Dhaka deadline conversion, student upload rules, and scoped file downloads.
- **Marksheets:** Grade and Marksheet models, a shared classification helper, mark entry, per-student publish and withhold controls, and the Student results view.

For bulk mark entry, I asked for one **Save all marks** button per student and kept publishing as a separate Staff action. Codex implemented the form and used a Prisma transaction to save the changes together. Codex verified against a disposable PostgreSQL database that a batch containing a mark of 101 leaves every grade unchanged and that valid marks stay hidden from students until Staff publishes the marksheet.

Every stage was exercised against the running app, including invalid input, combined filters, two concurrent-creation checks, overpayment rejection, a balance clearing that removes the overdue flag, late submissions, withheld results, and marks at 0, 39, 40, 59, 60, 69, 70, and 100. `npm run lint`, `npm run build`, and a fresh-database setup were also checked.

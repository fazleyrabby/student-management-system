# Student Registry

This project is a focused Student Registry demo with four workflows: enrolment, fees and payments, assessment submissions, and marksheets. It is built with Next.js (App Router), PostgreSQL, and Prisma. The home page reads programmes from the database and switches between the Staff and Student demo views.

## Run locally

The local setup was tested with Node.js 26, npm 11, and PostgreSQL 18. From the project directory, install dependencies and copy the environment template if you are setting up a fresh checkout:

```sh
npm ci
cp .env.example .env
```

Create an empty PostgreSQL database and set `DATABASE_URL` in `.env` to the connection URL for a role that owns that database. Apply the migrations, generate the client, insert the demo records, and start Next.js:

```sh
npm run db:deploy
npm run db:generate
npm run db:seed
npm run dev -- --hostname 127.0.0.1
```

Open [127.0.0.1:3000](http://127.0.0.1:3000) to see **Student Registry** and the seeded programmes, **Computer Science** and **Business Studies**. Press Ctrl+C in the terminal to stop Next.js.

### Environment variables

- `DATABASE_URL` is the only required variable. It holds the PostgreSQL role, password, host, port, database name, and schema. Keep the real value in `.env`; the template `.env.example` shows the shape with a placeholder password. `.env` is ignored by Git.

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
6. In Student view, open the assessment title and upload a PDF or DOCX of up to 5 MB. You can replace your file before the deadline. For an assessment with an elapsed deadline, a student's first submission is marked **Late**. Open the same assessment in Staff view to see the file and its status.
7. In **Staff view**, open a student and use the **Results** section. Enter a whole-number mark from 0 to 100 for an assessment; the classification updates to Pass, Merit, or Distinction at 40, 60, and 70. **Publish marksheet** makes the results visible in Student view, and **Withhold marksheet** hides them again. A published marksheet must be withheld before a mark can be edited. The seeded data publishes Amina's and Rafi's marksheets and withholds the rest, and includes an ungraded assessment that reads **Not graded** rather than 0.

The role switch and student selector are for fictional local demo records. Anyone with access to the demo can pick a role and identity. The server re-checks the active role on every route, and the Student queries are scoped to the selected identity.

To update an existing local database to the latest schema, run `npm run db:deploy` and `npm run db:generate` from the project directory.

### Restart the project database on this Mac

This setup keeps PostgreSQL data in the ignored `.local/postgres` directory. From the project directory, start the existing instance if it is stopped:

```sh
/opt/homebrew/opt/postgresql@18/bin/pg_ctl \
  -D .local/postgres -l .local/postgres.log \
  -o "-h 127.0.0.1 -p 55432 -k '$PWD/.local/socket'" -w start
```

To stop PostgreSQL, run `/opt/homebrew/opt/postgresql@18/bin/pg_ctl -D .local/postgres -w stop`. Stopping the database preserves the records on disk.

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

Every stage was exercised against the running app, including invalid input, combined filters, two concurrent-creation checks, overpayment rejection, a balance clearing that removes the overdue flag, late submissions, withheld results, and marks at 0, 39, 40, 59, 60, 69, 70, and 100. `npm run lint`, `npm run build`, and a fresh-database setup were also checked.

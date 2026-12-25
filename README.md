# Task #5 — User Management Web Application

A simple, responsive user registration, authentication, and management web application built for Task #5.

## Tech Stack

- **Backend:** Node.js, Express.js, Express Session
- **Database:** MySQL 8, Sequelize ORM (`sequelize-cli` migrations)
- **Auth & Email:** `bcrypt`, Nodemailer
- **Frontend:** EJS, HTML, CSS, JavaScript, Bootstrap 5, Bootstrap Icons

## Features

- User registration (allows any non-empty password, including 1 character) with bcrypt hashing and asynchronous email confirmation
- Database-level unique index (`users_email_unique`) on `users.email` (separate from the primary key `id`)
- Duplicate email registration is handled by catching the Sequelize/MySQL unique constraint error (`ER_DUP_ENTRY`) rather than pre-checking in application code
- Unverified users can log in and manage users; blocked users cannot log in
- Confirmation link changes status from `unverified` to `active` (`blocked` stays `blocked`)
- User management table sorted by `lastLogin DESC` with checkbox multi-select and select-all header checkbox
- Persistent toolbar above the table (no buttons inside table rows):
  - **Block** (text button)
  - **Unblock** (icon button — only changes `blocked` to `active`)
  - **Delete** (icon button — permanently deletes from MySQL)
  - **Delete Unverified** (icon button — permanently deletes all `unverified` users)
- Server-side middleware verifies on every protected request that the current user still exists and is not blocked
- Blocking or deleting the current user invalidates the session and redirects to `/login`

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env` from `.env.example`:**
   ```bash
   copy .env.example .env
   ```
   Fill in your local MySQL password and session secret:
   ```env
   PORT=3000
   SESSION_SECRET=your-random-secret
   APP_URL=http://localhost:3000

   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=task5_users
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_SSL=false
   ```

3. **Create the MySQL database (if it does not exist yet):**
   ```sql
   CREATE DATABASE task5_users CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

4. **Run the migration:**
   ```bash
   npm run migrate
   ```
   This creates the `users` table with primary key `id` and the separate unique index `users_email_unique` on `email`.

5. **Verify the unique index in MySQL:**
   ```sql
   SHOW INDEX FROM task5_users.users;
   ```
   Confirm that both `PRIMARY` (`id`) and `users_email_unique` (`email`, `Non_unique = 0`) exist.

6. **Start the server:**
   ```bash
   npm start
   ```
   `npm start` applies any pending migrations first (the same `npm run migrate`), then starts the server. Already applied migrations are skipped. Open `http://localhost:3000`.

## Email Configuration

Email confirmation uses Nodemailer with SMTP credentials from `.env`:

- **Testing with Ethereal:** Create a free account at https://ethereal.email and use `SMTP_HOST=smtp.ethereal.email`, `SMTP_PORT=587`, `SMTP_SECURE=false`, plus the generated `SMTP_USER` and `SMTP_PASS`.
- **Gmail (testing):** Use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, your Gmail address in `SMTP_USER`, and a Gmail App Password in `SMTP_PASS`.
- If neither SMTP nor `BREVO_API_KEY` is set, registration still works, and the app says the email could not be sent.
- Send failures are logged as `Confirmation email FAILED` with the user id and the provider's error. Passwords, tokens and addresses are not logged.

### Email on Railway

Railway blocks outbound SMTP on the Free, Trial and Hobby plans, so Gmail SMTP times out there. Choose one:

- **Pro plan:** keep the Gmail `SMTP_*` variables and redeploy.
- **Any plan:** send over HTTPS with [Brevo](https://www.brevo.com) (free tier):
  1. In Brevo, verify the address you send from (Senders). A Gmail address works, but such mail may land in spam.
  2. Create an API key (SMTP & API, then API Keys). If Brevo's authorised IPs protection is on, turn it off for API keys, because Railway's outbound IP is not fixed.
  3. On the app service set `BREVO_API_KEY` and set `EMAIL_FROM` to the verified address.

`BREVO_API_KEY` takes priority over SMTP when both are set.

Confirmation links use `APP_URL` (for example `https://your-app.up.railway.app`). If it is empty or points to `localhost` on Railway, the app uses the service's `RAILWAY_PUBLIC_DOMAIN`.

## Deployment

### Railway

1. Add a MySQL database to the Railway project (do not point a deployed app to `localhost`).
2. On the app service, set `SESSION_SECRET`, `APP_URL` (the app's public URL), `DB_SSL=true`, `SMTP_*`, `EMAIL_FROM`, and the database variables. Use `DB_SSL=true` on Railway: without TLS, MySQL 8+ logins can fail after a database restart with a `caching_sha2_password` / RSA public key error. Reference the MySQL service for the database variables (replace `MySQL` if your service has another name):
   ```env
   DB_HOST=${{MySQL.MYSQLHOST}}
   DB_PORT=${{MySQL.MYSQLPORT}}
   DB_NAME=${{MySQL.MYSQLDATABASE}}
   DB_USER=${{MySQL.MYSQLUSER}}
   DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
   ```
3. Deploy. Railway runs `npm start`, which runs `npm run migrate` and only then `node server.js`. There is no manual migration step.

Leave the service's **Custom Start Command** empty. A command such as `node server.js` would skip the migrations.

**If a migration fails**, `npm start` exits with an error and the server does not start. The reason is in the deployment logs, above the npm error. Fix it and redeploy. MySQL does not roll back table changes, so a migration that stopped halfway may need cleanup before it can run again.

The startup migration assumes a single replica. With several replicas starting at once, move `npm run migrate` to Railway's pre-deploy command.

### Other hosts

Set the same environment variables and use `npm start`.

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
   Open `http://localhost:3000`.

## Email Configuration

Email confirmation uses Nodemailer with SMTP credentials from `.env`:

- **Testing with Ethereal:** Create a free account at https://ethereal.email and use `SMTP_HOST=smtp.ethereal.email`, `SMTP_PORT=587`, `SMTP_SECURE=false`, plus the generated `SMTP_USER` and `SMTP_PASS`.
- **Gmail (testing):** Use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, your Gmail address in `SMTP_USER`, and a Gmail App Password in `SMTP_PASS`.
- If SMTP variables are left blank, the app logs a warning on the server instead of faking email delivery.

## Deployment

1. Provision a hosted MySQL 8 database (do not point a deployed app to `localhost`).
2. Set the environment variables (`SESSION_SECRET`, `APP_URL`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`, and `SMTP_*`) on your hosting provider.
3. Run `npm run migrate` against the hosted database so the `users` table and `users_email_unique` index are created.
4. Start the app with `npm start`.

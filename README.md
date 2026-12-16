# Campus Lost and Found

Mobile app and REST API for the Campus Lost and Found Software Testing project.

- **Mobile**: React Native with Expo (Expo Router), in `mobile/`
- **Backend**: Node.js + Express, in `backend/`
- **Database**: PostgreSQL on Neon
- **Tests**: Jest unit tests (UT-01 to UT-18) and integration tests (IT-01 to IT-15)

## 1. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env` and set values from your Neon project (Neon dashboard -> **Connect** -> **Connection string**):

```
DATABASE_URL=postgresql://USER:PASSWORD@HOST.neon.tech/neondb?sslmode=require
JWT_SECRET=<a long random string>
PORT=4000
```

Create the tables and default categories, then add the fictional sample accounts:

```bash
npm run db:init
npm run db:seed
npm start
```

The API runs on `http://localhost:4000`. Check `GET /api/health`.

Seed accounts (from Section 7 of the test plan):

| Role | Email | Password | Student ID |
| --- | --- | --- | --- |
| Student | student.test@example.com | Pass@2026 | TEST001 |
| Student | another.test@example.com | Pass@2026 | TEST002 |
| Admin | admin.test@example.com | Admin@2026 | ADMIN01 |

## 2. Backend tests

```bash
cd backend
npm test               # all tests
npm run test:unit      # UT-01 to UT-18
npm run test:integration   # IT-01 to IT-15
```

Integration tests use an in-memory PostgreSQL (`pg-mem`) and never touch the Neon database. They do not need `DATABASE_URL`.

### Test case map

| Test ID | Test file | Method under test |
| --- | --- | --- |
| UT-01 to UT-05, UT-15 | `tests/unit/userService.test.js` | `validateEmail`, `validatePassword`, `validateStudentId` |
| UT-06 to UT-09, UT-16, UT-18 | `tests/unit/itemService.test.js` | `validateItemName`, `validateReportType`, `validateRequiredFields`, `canModifyReport` |
| UT-10 to UT-14, UT-17 | `tests/unit/claimService.test.js` | `canClaim`, `validateClaimExplanation`, `canSubmitDuplicateClaim` |
| IT-01 to IT-04 | `tests/integration/auth.integration.test.js` | Registration, duplicate email, login, invalid login |
| IT-05, IT-06, IT-07, IT-11, IT-12 | `tests/integration/items.integration.test.js` | Create Found/Lost, keyword search, filter, empty search |
| IT-08, IT-09, IT-10, IT-13 | `tests/integration/claims.integration.test.js` | Valid claim, returned item, mark returned, duplicate claim |
| IT-14, IT-15 | `tests/integration/admin.integration.test.js` | Role guard (403), admin delete report |

## 3. Mobile setup (Expo)

```bash
cd mobile
npm install
npx expo start
```

- On an Android phone: install **Expo Go**, connect the phone and the computer to the same Wi-Fi, then scan the QR code.
- On an Android emulator: press `a` in the Expo terminal (or run `npm run android`).

The app finds the API automatically: it calls port `4000` on the computer that runs the Expo dev server. If the phone cannot reach it, create `mobile/.env` with:

```
EXPO_PUBLIC_API_URL=http://<your-computer-wifi-ip>:4000
```

and restart Expo. For the Android emulator use `http://10.0.2.2:4000`.

### App screens

- **Login / Register**: create an account or log in. The session token is stored securely.
- **Browse**: see all reports, search by keyword, filter by Lost/Found and category, pull down to refresh.
- **Report**: create a Lost or Found report with an optional photo.
- **Claims**: see the ownership claims you sent.
- **Profile**: see your details, log out. Admins also see the list of registered users.
- **Report details**: read the full report. Students can claim a FOUND item. The report owner or an admin can view claims, mark the item as returned, or delete the report.

## 4. API overview

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | - | Create a student account |
| POST | `/api/auth/login` | - | Log in and get a token |
| GET | `/api/auth/me` | Token | Current user |
| GET | `/api/categories` | - | List categories |
| GET | `/api/items` | - | List items (`search`, `type`, `category`, `categoryId`, `status`) |
| GET | `/api/items/:id` | Optional | Item details (claims included for owner/admin) |
| POST | `/api/items` | Token | Create a Lost/Found report |
| PATCH | `/api/items/:id` | Owner/Admin | Update a report |
| DELETE | `/api/items/:id` | Owner/Admin | Delete a report |
| PATCH | `/api/items/:id/status` | Owner/Admin | Mark `RETURNED` or `AVAILABLE` |
| GET | `/api/items/:id/claims` | Owner/Admin | List claims on an item |
| POST | `/api/items/:id/claims` | Token | Submit an ownership claim |
| GET | `/api/claims/mine` | Token | Claims sent by the current user |
| GET | `/api/admin/users` | Admin | List all users |
| DELETE | `/api/admin/items/:id` | Admin | Remove a report |
| PATCH | `/api/admin/items/:id/status` | Admin | Change item status |

The plan's proposed stack was Android (Java/XML), Spring Boot, and MySQL/H2. This project uses the requested stack (React Native + Expo, Express, Neon PostgreSQL) and keeps the same layers, classes, method names, and test cases.

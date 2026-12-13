# EDUCORE backend

Django 4.2 + Django REST Framework, JWT auth, PostgreSQL.

## Run

```bash
cp backend/.env.example backend/.env
docker compose up --build            # migrates automatically, serves :8000
docker compose exec web python manage.py seed_demo         # optional demo data
docker compose exec web python manage.py createsuperuser   # real admin account
docker compose exec web python manage.py test              # 73 tests
```

Without Docker: `pip install -r requirements.txt`, point `DATABASE_URL` at any database
(`sqlite:///db.sqlite3` works for local work), then `migrate`, `runserver`.

## Configuration (`.env`)

| Variable | Purpose |
|---|---|
| `SECRET_KEY`, `DATABASE_URL` | required |
| `DEBUG` | `True` locally. When `False`, HTTPS redirect, secure cookies and HSTS are enabled |
| `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS` | comma-separated |
| `SECURE_SSL_REDIRECT` | set `False` if TLS is terminated elsewhere without `X-Forwarded-Proto` |
| `SCHOOL_NAME`, `SCHOOL_ADDRESS` | printed on report cards |
| `SENTRY_DSN` | optional error reporting |

Production: use the gunicorn command in the Dockerfile and run `collectstatic` (WhiteNoise serves static files).

## Roles

`admin`, `head_teacher`, `dos`, `bursar`, `teacher`, `non_teaching`. Every endpoint requires a JWT.
`POST /api/auth/login/` with `{email, password}` returns `access`, `refresh`, `role`, `name`, `id` (rate limited to 20/min).

## Endpoints (all under `/api/`)

| Area | Endpoints | Who |
|---|---|---|
| Auth | `auth/login/`, `auth/refresh/` | public |
| Dashboard | `dashboard/`, `analytics/summary/` | any role (metrics depend on role) |
| Students | `students/` (CRUD, `?search= &year= &status= &stream=`), `streams/`, `class-levels/`, `dormitories/`, `clubs/` | read: all; write: admin, head_teacher |
| Staff | `staff/` (CRUD), `subjects/`, `departments/` | read: all; write: admin, head_teacher |
| Announcements | `announcements/` | read: all; write: admin, head_teacher |
| Timetable | `timetable/slots/` (`?streamId= &teacherId= &year=`), `timetable/periods/` | read: all; write: admin, head_teacher, dos |
| Schemes / lesson plans | `schemes/`, `lesson-plans/` (+ `{id}/approve/`, `{id}/request-revision/`), `submissions/`, `submissions/{sow-ID or lp-ID}/review/` | teachers own theirs; dos, head_teacher, admin review |
| Marks | `terms/`, `marks/?stream=&subject=&term=`, `marks/submit/`, `marks/status/` | submit: teacher; status: dos, admin, head_teacher |
| Continuous assessment (CBC) | `assessments/?streamId= &subjectId= &termId=`, `assessments/bulk-submit/` | write: teacher; read: teacher, dos, admin, head_teacher |
| Attendance | `attendance/?streamId=&date=`, `attendance/submit/`, `attendance/summary/?streamId=&dateFrom=&dateTo=` | teacher, dos, admin, head_teacher (non_teaching: read) |
| Fees | `fees/` (`?termId= &streamId= &search=`), `fees/summary/`, `fees/payments/` (POST), `fees/payments/history/`, `fees/structures/`, `fees/bursaries/`, `fees/expenses/` | bursar, admin (head_teacher: read-only) |
| Report cards | `reports/student/{id}/?termId=`, `reports/student/{id}/pdf/?termId=` | teacher, dos, admin, head_teacher |
| Portfolios | `portfolios/` (`?studentNumber= &streamId=`) | teacher, dos, admin, head_teacher |

## Business rules worth knowing

- **Fees:** expected = fee-structure amount x active students in the stream. Payments cannot exceed the outstanding balance and must match the student's stream. Balances are recomputed on payment save and delete.
- **Marks:** Test 1 (30) + Test 2 (30) + Exam (40) = total /100; grade A >=80, B >=70, C >=60, D >=50, else F. A summary is only "submitted" when all three are in.
- **CBC continuous assessment:** activities scored 0-3, project 0-10; total = (average of activities / 3) x 10 + project, out of 20. Outstanding >= 16, Moderate >= 12, else Basic.
- **Attendance:** one record per student per day; re-submitting a register updates it. Future dates rejected. "Attendance %" counts present + late.
- **Bursaries** are recorded and counted but do not yet reduce a student's expected fee.
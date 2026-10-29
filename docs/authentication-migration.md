# Authentication migration

Before deploying the account-provisioning changes, apply the migration from the
repository root:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U <database-user> -d <database-name> -f database/20261019_add_must_change_password.sql
```

It adds `users.must_change_password` with a default of `FALSE`, so existing
accounts are not prompted to change their passwords. New Employee and Manager
accounts created through `POST /api/employees` are marked `TRUE` until they
successfully use `PATCH /api/auth/change-password`.

Employee codes and company login aliases do not need a database counter or
sequence migration. The provisioning transaction takes a PostgreSQL advisory
transaction lock before finding the highest existing suffix and inserts both
the user and employee rows in the same transaction.

BEGIN;

CREATE TABLE IF NOT EXISTS departments (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS departments_name_case_insensitive_key
  ON departments (LOWER(BTRIM(name)));

INSERT INTO departments (name)
SELECT DISTINCT BTRIM(department)
FROM employees
WHERE BTRIM(department) <> ''
  AND NOT EXISTS (
    SELECT 1
    FROM departments
    WHERE LOWER(BTRIM(departments.name)) = LOWER(BTRIM(employees.department))
  );

COMMIT;

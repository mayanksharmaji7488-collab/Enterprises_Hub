import pool from "./db";

type DefaultAccount = {
  name: string;
  email: string;
  passwordHash: string;
  role: "Admin" | "Employee";
};

// These hashes provision the initial accounts once. Later password changes are
// preserved by the bootstrap record created for each account.
const DEFAULT_ACCOUNTS: DefaultAccount[] = [
  {
    name: "EnterpriseHub Admin",
    email: "admin@enterprisehub.com",
    passwordHash: "$2b$10$6MWPtBTFG1msIrgAmiWJKeUmaW2.tnYlO6JZ4gHOrfTcm6UKPHVSW",
    role: "Admin",
  },
  {
    name: "Employee 003",
    email: "employee003@eh.ac.in",
    passwordHash: "$2b$10$abSDVUmf5i/sKaxjL4OwtujCg5j3s4LW1QbEUNdB0aggIg/fCVuPC",
    role: "Employee",
  },
];

const BOOTSTRAP_LOCK = 139117314;

export async function bootstrapDefaultAccounts() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [BOOTSTRAP_LOCK]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS application_bootstrap_records (
        key VARCHAR(150) PRIMARY KEY,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    for (const account of DEFAULT_ACCOUNTS) {
      await client.query("SAVEPOINT default_account");

      try {
      const bootstrapKey = `initial-account:${account.email}`;
      const bootstrapResult = await client.query<{ key: string }>(
        "SELECT key FROM application_bootstrap_records WHERE key = $1",
        [bootstrapKey],
      );
      const isFirstProvision = bootstrapResult.rows.length === 0;

      if (!isFirstProvision) {
        await client.query("RELEASE SAVEPOINT default_account");
        continue;
      }

      await client.query(
        `INSERT INTO roles (name, description)
         VALUES ($1, $2)
         ON CONFLICT (name) DO NOTHING`,
        [account.role, `${account.role} account role`],
      );

      const roleResult = await client.query<{ id: number }>(
        "SELECT id FROM roles WHERE name = $1",
        [account.role],
      );
      const role = roleResult.rows[0];

      if (!role) {
        throw new Error(`Could not provision the ${account.role} role.`);
      }

      const existingUser = await client.query<{ id: number }>(
        `SELECT id
         FROM users
         WHERE LOWER(email) = LOWER($1)
         FOR UPDATE`,
        [account.email],
      );

      const userResult =
        existingUser.rows.length > 0
          ? await client.query<{ id: number }>(
              `UPDATE users
               SET name = $1,
                   password_hash = $2,
                   role_id = $3,
                   must_change_password = FALSE
               WHERE id = $4
               RETURNING id`,
              [
                account.name,
                account.passwordHash,
                role.id,
                existingUser.rows[0].id,
              ],
            )
          : await client.query<{ id: number }>(
              `INSERT INTO users (name, email, password_hash, role_id, must_change_password)
               VALUES ($1, $2, $3, $4, FALSE)
               RETURNING id`,
              [account.name, account.email, account.passwordHash, role.id],
            );

      if (account.role === "Employee") {
        const userId = userResult.rows[0].id;
        const linkedEmployee = await client.query<{ id: number }>(
          `UPDATE employees
           SET user_id = $1, updated_at = CURRENT_TIMESTAMP
           WHERE LOWER(email) = LOWER($2)
             AND user_id IS NULL
           RETURNING id`,
          [userId, account.email],
        );

        if (linkedEmployee.rows.length === 0) {
          await client.query(
            `INSERT INTO employees (
               user_id, employee_code, first_name, last_name, email, phone,
               department, position, joining_date, salary, status
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_DATE, 0, 'Active')`,
            [
              userId,
              "EMP003",
              "Employee",
              "003",
              account.email,
              "",
              "General",
              "Employee",
            ],
          );
        }
      }

      await client.query(
        "INSERT INTO application_bootstrap_records (key) VALUES ($1)",
        [bootstrapKey],
      );
      await client.query("RELEASE SAVEPOINT default_account");
      } catch (error) {
        await client.query("ROLLBACK TO SAVEPOINT default_account");
        console.error(`Default ${account.role} account bootstrap failed:`, error);
      }
    }

    await client.query("COMMIT");
    console.log("Default EnterpriseHub accounts are ready.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

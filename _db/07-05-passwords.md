---
title: "Passwords"
order: 5
level: access-control
summary: "The password lifecycle in both engines: setting without leaking, expiry, failed-login lockout, and rotating a secret without downtime."
topics: ["VALID UNTIL", "PASSWORD EXPIRE", "FAILED_LOGIN_ATTEMPTS", "RETAIN CURRENT PASSWORD"]
takeaways:
  - "PostgreSQL has no lockout: end dates are `VALID UNTIL`, and `auth_delay` (a preloaded module) only slows guessing down."
  - "A wrong, expired or missing password gives the client one message; the server log says which, such as `has an expired password`."
  - "Changing a PostgreSQL password does not end open sessions; new connections need the new one, so roll the apps' secret too."
  - "MySQL `RETAIN CURRENT PASSWORD` keeps old and new passwords valid together for a smooth rotation; `DISCARD OLD PASSWORD` ends it."
  - "`FAILED_LOGIN_ATTEMPTS` plus `PASSWORD_LOCK_TIME` (in days) locks an account; `ALTER USER ... ACCOUNT UNLOCK` resets it."
---

## A password has a life

A password is created, used, sometimes forgotten, sometimes leaked, and eventually replaced. The server can help with the middle and the end of that life: end dates, locking after too many failures, and ways to switch to a new secret without taking an application down. How the server checks the password against the stored hash is in the Authentication module; here is the policy around it.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 218" role="img" aria-label="Two lanes show a rotation without downtime. MySQL with dual passwords: step 1 set the new password and retain the old one, step 2 roll out the new secret to the applications, step 3 discard the old password. PostgreSQL with two login roles: step 1 set a password on the spare role, step 2 roll the applications over to the spare role, step 3 set NOLOGIN on the old role.">
    <defs><marker id="a0705-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="0" y="12">MySQL: dual passwords</text>
    <g class="node node--proc"><rect x="0" y="28" width="220" height="40" rx="8" /><text x="110" y="48">1 new pw, keep old</text></g>
    <g class="node node--call"><rect x="250" y="28" width="220" height="40" rx="8" /><text x="360" y="48">2 roll out new secret</text></g>
    <g class="node node--ok"><rect x="500" y="28" width="220" height="40" rx="8" /><text x="610" y="48">3 DISCARD OLD PASSWORD</text></g>
    <path class="edge" d="M220 48H248" marker-end="url(#a0705-arrow)" />
    <path class="edge" d="M470 48H498" marker-end="url(#a0705-arrow)" />
    <text class="band-label" x="0" y="124">PostgreSQL: two login roles</text>
    <g class="node node--proc"><rect x="0" y="140" width="220" height="40" rx="8" /><text x="110" y="160">1 password on spare</text></g>
    <g class="node node--call"><rect x="250" y="140" width="220" height="40" rx="8" /><text x="360" y="160">2 roll apps to spare</text></g>
    <g class="node node--ok"><rect x="500" y="140" width="220" height="40" rx="8" /><text x="610" y="160">3 NOLOGIN on old role</text></g>
    <path class="edge" d="M220 160H248" marker-end="url(#a0705-arrow)" />
    <path class="edge" d="M470 160H498" marker-end="url(#a0705-arrow)" />
  </svg>
  <figcaption>Both rotations let the old secret live until every client has the new one</figcaption>
</figure>

## Setting a password without leaking it

A password typed into SQL is visible in the places SQL goes: the shell history, the `psql` history, and the server log if statements are logged. Prefer the paths that never show it:

| Task | Safer way | Avoid |
|---|---|---|
| PostgreSQL password for a person | `\password rolename` in `psql`, which hashes it on the client | `ALTER ROLE r PASSWORD 'plain'` typed by hand |
| PostgreSQL role from a script | read the secret from the secret store and pass an already-hashed value, or use `createuser --pwprompt` | a plain password inside a file in git |
| MySQL password for a person | `ALTER USER USER() IDENTIFIED BY ...` inside an interactive session they own | the password on a `mysql -p...` command line |
| MySQL account from a script | `IDENTIFIED BY RANDOM PASSWORD` and store the value it prints | a fixed password shared across environments |
| Client credentials | `.pgpass` and option files with mode `0600` (see [Connecting]({{ site.baseurl }}{% link _db/01-03-connecting.md %})) | passwords in `DATABASE_URL` that gets logged |

The examples in this section put plain passwords in the SQL so that you can follow them. The server stores only a hash, but the statement itself can be logged, and PostgreSQL's own documentation warns about exactly that. Where the secret lives and how it reaches the application is a platform topic: [Secret objects]({{ site.baseurl }}{% link _ctr/13-01-secret-objects.md %}) covers Kubernetes Secrets and [Rotating secrets]({{ site.baseurl }}{% link _srs/18-06-rotating-secrets.md %}) covers doing it after an incident.

## PostgreSQL

A password belongs to the role and is stored as a hash in `pg_authid` (only superusers can read it; `pg_roles` shows asterisks). New passwords use the format named by `password_encryption`, `scram-sha-256` by default. A role can have no password at all, which makes password methods fail for it.

### End dates, limits and empty passwords

`VALID UNTIL` ends a password on a date. After it, logins fail, and the client cannot tell why:

```
postgres=# ALTER ROLE shop_app VALID UNTIL '2026-12-01';
ALTER ROLE
postgres=# select rolname, rolvaliduntil from pg_roles where rolname = 'shop_app';
 rolname  |     rolvaliduntil      
----------+------------------------
 shop_app | 2026-12-01 00:00:00+00
$ psql -h 172.17.0.2 -U shop_app -d shop -c "select 1"
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  password authentication failed for user "shop_app"
```

The server log has the reason:

```
DETAIL:  User "shop_app" has an expired password.
```

The same pattern holds for a role with `PASSWORD NULL`: the client sees the generic failure and the log says `User "shop_app" has no password assigned.` An expiry applies only to password logins, not to a `cert` or `peer` line. `ALTER ROLE ... VALID UNTIL 'infinity'` removes it.

`CONNECTION LIMIT` caps parallel sessions per role, a cheap protection against a leaked application credential used from many places or a runaway pool:

```
postgres=# ALTER ROLE shop_app CONNECTION LIMIT 1;
$ psql -h 172.17.0.2 -U shop_app -d shop -c "select 2"        # while one session is open
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  too many connections for role "shop_app"
```

### No lockout

PostgreSQL does not count failed logins and never locks a role because of them. What exists:

- The `auth_delay` module (in `shared_preload_libraries`, so it needs a restart) waits `auth_delay.milliseconds` before reporting a failure, which slows brute force down but also keeps the connection slot busy.
- `pg_hba.conf` limits who can try at all (`reject` lines, narrow CIDRs).
- Log analysis and a firewall rule for repeat offenders belong to the platform.

The `passwordcheck` module can reject weak passwords, but it can only judge a password that arrives in clear text, which `\password` and `createuser` avoid by hashing on the client, so do not count on it for strength policy.

### Rotating

Changing the password ends nothing that is already open. Only new connections need the new one:

```
$ psql -h 172.17.0.2 -U shop_app -d shop -c "select 'old session still alive' from pg_sleep(3)" &
postgres=# ALTER ROLE shop_app PASSWORD 'app-pw-2';
ALTER ROLE
$ psql -h 172.17.0.2 -U shop_app -d shop -c "select 1"            # old password, new session
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  password authentication failed for user "shop_app"
$ psql -h 172.17.0.2 -U shop_app -d shop -c "select 'new password works'"
 new password works
 old session still alive
```

With a connection pool this means a quiet period followed by errors: the pool's existing connections work until they are recycled, and then every reconnect needs the new secret. So rotate the secret in the application's store first or at the same moment, and restart or reload the pool.

To avoid the gap, use two login roles that share one group, and move the application from one to the other. Their grants live on the group (see Group roles), so both roles can do the same work:

```
postgres=# CREATE ROLE shop_app_a LOGIN PASSWORD 'pw-a-1' IN ROLE shop_rw;
postgres=# CREATE ROLE shop_app_b LOGIN PASSWORD 'pw-b-1' IN ROLE shop_rw;
```

The application runs as `shop_app_a`. To rotate, give `shop_app_b` a new password, roll the application to it, and retire the first role:

```
postgres=# ALTER ROLE shop_app_a NOLOGIN;
$ psql -h 172.17.0.2 -U shop_app_a -d shop -c "select 1"
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  role "shop_app_a" is not permitted to log in
```

The next rotation reverses the roles. Because the application never owns objects (the migration role does, see Standard set), swapping its login role loses nothing.

## MySQL

MySQL keeps more of the policy inside the server. One account carries most of the examples below. It expires every 90 days, remembers its last five passwords and tracks failed logins (explained next):

```
mysql> CREATE USER 'shop_job'@'172.17.0.%' IDENTIFIED BY 'Job-pw-1-ok'
    ->   FAILED_LOGIN_ATTEMPTS 3 PASSWORD_LOCK_TIME 1
    ->   PASSWORD EXPIRE INTERVAL 90 DAY PASSWORD HISTORY 5;
mysql> SELECT user, password_lifetime, account_locked, User_attributes->>'$.Password_locking' AS locking FROM mysql.user WHERE user = 'shop_job';
+----------+-------------------+----------------+------------------------------------------------------------+
| user     | password_lifetime | account_locked | locking                                                    |
+----------+-------------------+----------------+------------------------------------------------------------+
| shop_job |                90 | N              | {"failed_login_attempts": 3, "password_lock_time_days": 1} |
+----------+-------------------+----------------+------------------------------------------------------------+
```

### Expiry and history

| Option | Effect | Where |
|---|---|---|
| `PASSWORD EXPIRE` | expires the password now; the next login must change it | per account |
| `PASSWORD EXPIRE INTERVAL n DAY` | expires every `n` days from the last change | per account |
| `PASSWORD EXPIRE NEVER` or `DEFAULT` | never, or follow the server default | per account |
| `default_password_lifetime` | the server default in days; `0` (the default) means never | `[mysqld]` or `SET PERSIST` |
| `PASSWORD HISTORY n`, `PASSWORD REUSE INTERVAL n DAY` | refuse a new password that matches the last `n`, or one used in the last `n` days | per account, or the `password_history` and `password_reuse_interval` variables |
| `PASSWORD REQUIRE CURRENT` | a password change must supply the current one | per account, or `password_require_current` |

An expired password lets the client connect but only to change it:

```
mysql> ALTER USER 'shop_job'@'172.17.0.%' PASSWORD EXPIRE;
$ mysql -h 172.17.0.3 -u shop_job -p -e "select 1"
Please use --connect-expired-password option or invoke mysql in interactive mode.
$ mysql -h 172.17.0.3 -u shop_job -p --connect-expired-password -e "select 1"
ERROR 1820 (HY000) at line 1: You must reset your password using ALTER USER statement before executing this statement.
$ mysql -h 172.17.0.3 -u shop_job -p --connect-expired-password -e "ALTER USER USER() IDENTIFIED BY 'Job-pw-3-ok'; select 'back in' as login"
+---------+
| login   |
+---------+
| back in |
+---------+
```

The history rule is checked on every change, so even setting the password an account already has is refused when `PASSWORD HISTORY` is on:

```
mysql> ALTER USER 'shop_job'@'172.17.0.%' IDENTIFIED BY 'Job-pw-1-ok';      -- the current password
ERROR 3638 (HY000): Cannot use these credentials for 'shop_job@172.17.0.%' because they contradict the password history policy
```

Do not set an expiry on a service account unless the application can change its own password: it will start failing on day 91 with an expired-password error. Use `PASSWORD EXPIRE NEVER` for service accounts and rotate them on purpose. Expiry fits people.

### Lockout after failures

`FAILED_LOGIN_ATTEMPTS` and `PASSWORD_LOCK_TIME` turn on tracking for one account. The lock time is in **days**, so the shortest automatic lock is one day:

```
$ for i in 1 2 3; do mysql -h 172.17.0.3 -u shop_job -pwrong -e "select 1"; done
ERROR 1045 (28000): Access denied for user 'shop_job'@'172.17.0.3' (using password: YES)
ERROR 1045 (28000): Access denied for user 'shop_job'@'172.17.0.3' (using password: YES)
ERROR 3955 (HY000): Access denied for user 'shop_job'@'172.17.0.3'. Account is blocked for 1 day(s) (1 day(s) remaining) due to 3 consecutive failed logins.
$ mysql -h 172.17.0.3 -u shop_job -p -e "select 'in' as login"      # right password, still blocked
ERROR 3955 (HY000): Access denied for user 'shop_job'@'172.17.0.3'. Account is blocked for 1 day(s) (1 day(s) remaining) due to 3 consecutive failed logins.
```

Failures must be consecutive, and a success resets the count. The block is separate from `account_locked`, which stays `N`. An administrator ends it early:

```
mysql> ALTER USER 'shop_job'@'172.17.0.%' ACCOUNT UNLOCK;
$ mysql -h 172.17.0.3 -u shop_job -p -e "select 'in' as login"
+-------+
| login |
+-------+
| in    |
+-------+
```

Other resets are `FLUSH PRIVILEGES` and a server restart (both for all accounts), and an `ALTER USER` that sets either option. A lockout is a denial-of-service tool for whoever knows an account name, so use it on accounts with human or exposed use, and not on the application account that the whole site depends on.

> **Note:** `ACCOUNT LOCK` is different: it is a permanent switch by the administrator, with the message `Account is locked.` Use it to park an account you are not ready to drop.

### Rotating with two passwords

`RETAIN CURRENT PASSWORD` keeps the old password as a second valid one while the new one becomes the primary. Both log in until you discard the old:

```
mysql> ALTER USER 'shop_job'@'172.17.0.%' IDENTIFIED BY 'Job-pw-2-ok' RETAIN CURRENT PASSWORD;
$ mysql -h 172.17.0.3 -u shop_job -pJob-pw-1-ok -e "select 'old password' as works"
+--------------+
| works        |
+--------------+
| old password |
+--------------+
$ mysql -h 172.17.0.3 -u shop_job -pJob-pw-2-ok -e "select 'new password' as works"
+--------------+
| works        |
+--------------+
| new password |
+--------------+
mysql> ALTER USER 'shop_job'@'172.17.0.%' DISCARD OLD PASSWORD;
$ mysql -h 172.17.0.3 -u shop_job -pJob-pw-1-ok -e "select 'old password' as works"
ERROR 1045 (28000): Access denied for user 'shop_job'@'172.17.0.3' (using password: YES)
```

This is the zero-downtime rotation: set the new password, update every client at its own pace, then discard. An account holds at most two passwords at a time.

For a script, let the server pick the secret:

```
mysql> ALTER USER 'shop_job'@'172.17.0.%' IDENTIFIED BY RANDOM PASSWORD ACCOUNT UNLOCK;
+----------+------------+----------------------+-------------+
| user     | host       | generated password   | auth_factor |
+----------+------------+----------------------+-------------+
| shop_job | 172.17.0.% | )1!Bm.}dObm*Zd-22fbF |           1 |
+----------+------------+----------------------+-------------+
```

The password appears once, in that result, and nowhere else.

### Strength

Strength rules need the `validate_password` component. The [First login]({{ site.baseurl }}{% link _db/05-07-first-login.md %}) module showed that a hand-made server lacks it and the RPM packages have it. Once installed, weak passwords are refused at `CREATE USER` and `ALTER USER`:

```
mysql> INSTALL COMPONENT 'file://component_validate_password';
mysql> CREATE USER 'weak'@'172.17.0.%' IDENTIFIED BY 'short';
ERROR 1819 (HY000): Your password does not satisfy the current policy requirements
```

Settings for the policy live in the `validate_password.*` variables (policy `MEDIUM`, length 8 by default).

## PostgreSQL vs MySQL

| | PostgreSQL | MySQL |
|---|---|---|
| Storage | hash in `pg_authid`, format from `password_encryption` | hash in `mysql.user`, plugin per account |
| Expiry | `VALID UNTIL` timestamp | `PASSWORD EXPIRE INTERVAL`, `default_password_lifetime` |
| Expired login | refused, reason only in the log | connects, but must change the password |
| Lockout | none built in (`auth_delay` slows it) | `FAILED_LOGIN_ATTEMPTS`, `PASSWORD_LOCK_TIME` (days) |
| Strength check | `passwordcheck` (weak, cleartext only) | `validate_password` component |
| Zero-downtime rotation | two login roles in one group | `RETAIN CURRENT PASSWORD` |
| Park an account | `ALTER ROLE r NOLOGIN` | `ALTER USER ... ACCOUNT LOCK` |
| Random password | no | `IDENTIFIED BY RANDOM PASSWORD` |

> **Key idea:** Decide the rotation before you need it. MySQL can hold two passwords at once, PostgreSQL cannot, so there you keep a second login role ready. In either engine make service accounts non-expiring and rotated on purpose, and put expiry and lockout where a person can recover.

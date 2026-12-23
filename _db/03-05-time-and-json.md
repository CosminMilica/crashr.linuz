---
title: "Time & JSON"
order: 5
level: changing-data
summary: "Timestamps and time zones (timestamptz versus DATETIME and TIMESTAMP), what each engine converts for you, and JSON columns: jsonb and JSON, reading and changing documents, and when not to use them."
topics: ["timestamptz", "DATETIME", "jsonb", "JSON"]
takeaways:
  - "Store instants in UTC: `timestamptz` in PostgreSQL, `TIMESTAMP` or a UTC `DATETIME` in MySQL, and convert only for display."
  - "PostgreSQL `timestamp` has no zone and silently ignores the session time zone; `timestamptz` converts on input and output."
  - "MySQL `TIMESTAMP` is converted by the session `time_zone` but ends in 2038; `DATETIME` stores the text you gave it."
  - "Use `jsonb` in PostgreSQL; both engines normalize documents, so key order and duplicate keys are not preserved."
  - "Filter and join on real columns; keep JSON for payloads whose shape varies, and read it with `->>` and `->`."
---

## An instant is not a wall-clock reading

"2026-06-01 12:00" means nothing until you know where. A server in Bucharest, one in Virginia and a laptop in UTC all call something "noon". Most production bugs here come from storing a local reading with no zone, so the stored value cannot be put back on the timeline after a daylight-saving change or a move to another region.

The cure is the same in both engines: store the **instant** (a point on the UTC timeline), and convert to a local time only when you show it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="One instant, 12:00 UTC on 2026-06-01, is stored once. A session whose time zone is UTC shows 12:00, a session in Europe/Bucharest shows 15:00, and a session in America/New_York shows 08:00. A MySQL DATETIME column is not converted: every session shows the text that was stored.">
    <defs><marker id="b0305-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 82C300 82 320 26 400 26" marker-end="url(#b0305-head)" />
    <path class="edge" d="M222 82H400" marker-end="url(#b0305-head)" />
    <path class="edge" d="M222 82C300 82 320 138 400 138" marker-end="url(#b0305-head)" />
    <g class="node node--call"><rect x="2" y="52" width="220" height="60" rx="8" /><text x="112" y="72">stored instant</text><text x="112" y="92">12:00 UTC</text></g>
    <g class="node node--ok"><rect x="402" y="6" width="356" height="40" rx="8" /><text x="580" y="26">UTC session: 12:00</text></g>
    <g class="node node--ok"><rect x="402" y="62" width="356" height="40" rx="8" /><text x="580" y="82">Europe/Bucharest session: 15:00</text></g>
    <g class="node node--ok"><rect x="402" y="118" width="356" height="40" rx="8" /><text x="580" y="138">America/New_York session: 08:00</text></g>
    <path class="edge" d="M222 210H400" marker-end="url(#b0305-head)" />
    <g class="node node--muted"><rect x="2" y="190" width="220" height="40" rx="8" /><text x="112" y="210">DATETIME text</text></g>
    <g class="node node--muted"><rect x="402" y="190" width="356" height="40" rx="8" /><text x="580" y="210">same text in every session</text></g>
  </svg>
  <figcaption>A timestamp with a zone is stored once and shown in each session's zone; a MySQL DATETIME is never converted</figcaption>
</figure>

## PostgreSQL: timestamptz

`timestamptz` (`timestamp with time zone`) stores a UTC instant. The name misleads: it does not store the zone you gave. On input it converts to UTC, and on output it converts to the session's `TimeZone` setting. The shop uses it for `created_at` and `ordered_at`:

```
shop=# SHOW timezone;
 TimeZone 
----------
 Etc/UTC
(1 row)

shop=# SELECT id, ordered_at FROM orders WHERE id = 1;
 id |       ordered_at       
----+------------------------
  1 | 2026-01-06 10:00:00+00
(1 row)

shop=# SET timezone = 'Europe/Bucharest';
SET
shop=# SELECT id, ordered_at FROM orders WHERE id = 1;
 id |       ordered_at       
----+------------------------
  1 | 2026-01-06 12:00:00+02
(1 row)

shop=# SELECT ordered_at AT TIME ZONE 'UTC' AS naive_utc FROM orders WHERE id = 1;
      naive_utc      
---------------------
 2026-01-06 10:00:00
(1 row)
```

The same row shows 10:00 and 12:00 and is still one instant. `AT TIME ZONE 'UTC'` turns it into a plain `timestamp`, a wall-clock reading with no zone. That plain type (`timestamp without time zone`) is the one to avoid for events: it ignores the session zone completely.

```
shop=# CREATE TEMP TABLE tz (a timestamp, b timestamptz);
shop=# INSERT INTO tz VALUES ('2026-06-01 12:00:00', '2026-06-01 12:00:00');
shop=# SET timezone = 'America/New_York';
shop=# SELECT * FROM tz;
          a          |           b            
---------------------+------------------------
 2026-06-01 12:00:00 | 2026-06-01 08:00:00-04
(1 row)
```

The insert ran in a UTC session, so `b` is noon UTC, which New York shows as 08:00. Column `a` still says 12:00, with no way to tell which zone it meant. Use `timestamp` only for a value that really is a local reading, such as "the store opens at 09:00", and `date` for a calendar day.

Two more details: `now()` is the start time of the current transaction, so it does not move inside one; and `interval` does date arithmetic (`now() - interval '1 day'`).

## MySQL: DATETIME and TIMESTAMP

MySQL has two types with similar looks and opposite behavior:

| | `DATETIME` | `TIMESTAMP` |
|---|---|---|
| Stored as | the date and time you wrote | UTC instant |
| Converted by session `time_zone` | no | yes, on input and output |
| Range | years 1000 to 9999 | 1970-01-01 00:00:01 UTC to 2038-01-19 03:14:07 UTC |
| Fractions | `DATETIME(6)` for microseconds | `TIMESTAMP(6)` |

```
mysql> CREATE TEMPORARY TABLE tz (a DATETIME, b TIMESTAMP);
mysql> INSERT INTO tz VALUES ('2026-06-01 12:00:00', '2026-06-01 12:00:00');
mysql> SET time_zone = '+02:00';
mysql> SELECT * FROM tz;
+---------------------+---------------------+
| a                   | b                   |
+---------------------+---------------------+
| 2026-06-01 12:00:00 | 2026-06-01 14:00:00 |
+---------------------+---------------------+
mysql> SET time_zone = 'Europe/Bucharest';
mysql> SELECT * FROM tz;
+---------------------+---------------------+
| a                   | b                   |
+---------------------+---------------------+
| 2026-06-01 12:00:00 | 2026-06-01 15:00:00 |
+---------------------+---------------------+
```

The `TIMESTAMP` moved with the session and the `DATETIME` did not. The upper limit is a real deadline for any column that holds future dates:

```
mysql> INSERT INTO tz (b) VALUES ('2040-01-01 00:00:00');
ERROR 1292 (22007): Incorrect datetime value: '2040-01-01 00:00:00' for column 'b' at row 1
```

The shop's `DATETIME` columns hold UTC by agreement, so a `DATETIME` with the discipline "always UTC, convert in the application" is a common safe choice, and so is `TIMESTAMP` with its 2038 limit when that does not matter. What is not safe is a mix of session zones writing the same `DATETIME` column.

Setting the zone is a server and session matter:

| Where | PostgreSQL | MySQL |
|---|---|---|
| Server default | `timezone` in `postgresql.conf` | `default-time-zone = '+00:00'` in `[mysqld]` |
| Per session | `SET timezone = '...'` | `SET time_zone = '...'` |
| Per role or database | `ALTER ROLE app SET timezone = 'UTC'` | no equivalent; the application sets it on connect |
| Named zones such as `Europe/Bucharest` | built in | need the zone tables, loaded with `mysql_tzinfo_to_sql`; an unknown zone gives NULL in `CONVERT_TZ` |
| Current time | `now()`, `clock_timestamp()` | `NOW()`, `UTC_TIMESTAMP()` |

Run the servers and the applications in UTC, name the zone only at the edge, and check `SELECT @@global.time_zone, @@session.time_zone` (MySQL) after you take over a server: `SYSTEM` means "whatever the host's clock zone is".

## JSON

Sometimes the shape of the data varies: a payment provider's webhook, a feature-flag blob, an audit record. Both engines have a JSON column that validates the document and offers functions to read and change it. Add an `events` table to `shop` (a new table, with one JSON column):

```
CREATE TABLE events (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id    bigint NOT NULL REFERENCES orders (id),
    payload     jsonb NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);
INSERT INTO events (order_id, payload) VALUES
 (1, '{"type": "payment", "provider": "stripe", "amount": 104.40, "card": {"brand": "visa", "last4": "4242"}}'),
 (2, '{"type": "shipment", "carrier": "DHL", "tags": ["fragile", "express"]}'),
 (3, '{"type": "payment", "provider": "paypal", "amount": 39.00}');
```

In MySQL use `bigint UNSIGNED ... AUTO_INCREMENT`, `JSON`, `datetime ... DEFAULT CURRENT_TIMESTAMP` and a `FOREIGN KEY` clause at the end.

| | PostgreSQL | MySQL |
|---|---|---|
| Types | `jsonb` (parsed, binary), `json` (stored as text) | `JSON` (parsed, binary) |
| Use | `jsonb`, nearly always | `JSON` |
| Get a part (as JSON) | `payload -> 'card'` | `payload -> '$.card'` |
| Get a value (as text) | `payload ->> 'provider'` | `payload ->> '$.provider'` |
| Path | `payload #>> '{tags,0}'` | `payload ->> '$.tags[0]'` |
| Contains | `payload @> '{"type": "payment"}'` | `JSON_CONTAINS(payload, '"payment"', '$.type')` |
| Has a key | `payload ? 'amount'` | `JSON_CONTAINS_PATH(payload, 'one', '$.amount')` |
| Change a value | `jsonb_set(payload, '{card,last4}', '"0000"')` | `JSON_SET(payload, '$.card.last4', '0000')` |
| Add or merge keys | <code>payload &#124;&#124; '{"reviewed": true}'</code> | `JSON_MERGE_PATCH(payload, '{"reviewed": true}')` |
| Remove a key | `payload - 'reviewed'` | `JSON_REMOVE(payload, '$.reviewed')` |

Reading:

```
shop=# SELECT id, payload -> 'card' AS card, payload ->> 'provider' AS provider,
shop-#        payload -> 'card' ->> 'brand' AS brand FROM events;
 id |                card                | provider | brand 
----+------------------------------------+----------+-------
  1 | {"brand": "visa", "last4": "4242"} | stripe   | visa
  2 |                                    |          | 
  3 |                                    | paypal   | 
(3 rows)

shop=# SELECT id, (payload ->> 'amount')::numeric AS amount
shop-# FROM events WHERE payload ? 'amount' ORDER BY amount DESC;
 id | amount 
----+--------
  1 | 104.40
  3 |  39.00
(2 rows)
```

`->>` returns text, so cast it (`::numeric`, or `CAST(... AS DECIMAL(10,2))` in MySQL) before you sort or add. Missing keys give NULL, not an error. In MySQL `->` keeps the quotes of a JSON string (`"visa"`) and `->>` removes them.

`jsonb_set` and `JSON_SET` change one key and return the new document. In PostgreSQL, `RETURNING` shows the result:

```
shop=# UPDATE events SET payload = jsonb_set(payload, '{card,last4}', '"0000"') WHERE id = 1 RETURNING payload;
                                                 payload                                                 
---------------------------------------------------------------------------------------------------------
 {"card": {"brand": "visa", "last4": "0000"}, "type": "payment", "amount": 104.40, "provider": "stripe"}
(1 row)
```

### What the engine does to your document

Both engines parse JSON on input and store a normalized form. That has three effects:

```
shop=# SELECT '{"b": 1, "a": 2, "a": 3}'::json, '{"b": 1, "a": 2, "a": 3}'::jsonb;
           json           |      jsonb       
--------------------------+------------------
 {"b": 1, "a": 2, "a": 3} | {"a": 3, "b": 1}
(1 row)

shop=# INSERT INTO events (order_id, payload) VALUES (1, '{"oops": }');
ERROR:  invalid input syntax for type json
LINE 1: INSERT INTO events (order_id, payload) VALUES (1, '{"oops": ...
                                                          ^
DETAIL:  Expected JSON value, but found "}".
CONTEXT:  JSON data, line 1: {"oops": }

mysql> INSERT INTO events (order_id, payload) VALUES (1, '{"oops": }');
ERROR 3140 (22032): Invalid JSON text: "Invalid value." at position 9 in value for column 'events.payload'.
```

- Invalid JSON is rejected on insert.
- Key order is not kept, and with a repeated key only the last value survives (plain `json` in PostgreSQL keeps the text as it came, which is why `jsonb` is the default choice).
- Numbers can change form: MySQL printed the amount 104.40 as `104.4`, PostgreSQL kept `104.40`.

### When to use JSON

| Good fit | Poor fit |
|---|---|
| a webhook or API payload you store as received | a field you filter, join or sort on every day |
| attributes that differ per row (product options) | anything that needs a foreign key or a `NOT NULL` rule |
| a settings blob read as a whole | numbers you add up or compare as money |

A JSON key you query often should become a real column. Both engines can index inside JSON (a GIN index on `jsonb`, an index on a generated column in MySQL), which the Indexes section covers, but a plain column is smaller, checked by constraints and easier for the planner to estimate.

> **Key idea:** Store instants, not wall-clock text (`timestamptz`, or `TIMESTAMP` or UTC `DATETIME` in MySQL) and run everything in UTC; use `jsonb` or `JSON` for payloads whose shape varies, remember the engine normalizes them, and promote any key you filter on to a real column.

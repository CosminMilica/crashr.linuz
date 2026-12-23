---
title: "Cheat sheet"
order: 9
level: querying
summary: "Section 2 on one page: clause order, NULL rules, joins, aggregates, subqueries, CTEs, window functions and the recipes for everyday questions."
topics: ["cheat sheet"]
---

## Querying on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/02-01-selecting.md %}">Selecting</a></h3>
    <dl>
      <dt>evaluation order</dt><dd><code>FROM</code>, <code>WHERE</code>, <code>GROUP BY</code>, <code>HAVING</code>, <code>SELECT</code>, <code>ORDER BY</code>, <code>LIMIT</code></dd>
      <dt>alias</dt><dd>usable in <code>ORDER BY</code>, not in <code>WHERE</code></dd>
      <dt>no <code>ORDER BY</code></dt><dd>no defined order; end the sort with the unique <code>id</code></dd>
      <dt>time range</dt><dd><code>&gt;= start AND &lt; next_start</code> on the bare column</dd>
      <dt><code>LIKE</code></dt><dd>case sensitive in PostgreSQL (<code>ILIKE</code>), insensitive in MySQL</dd>
      <dt><code>"x"</code></dt><dd>identifier in PostgreSQL, a string in MySQL</dd>
      <dt><code>7 / 2</code></dt><dd><code>3</code> in PostgreSQL, <code>3.5000</code> in MySQL</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/02-02-nulls.md %}">Nulls</a></h3>
    <dl>
      <dt><code>IS NULL</code></dt><dd>the only test; <code>= NULL</code> is never true</dd>
      <dt><code>WHERE</code></dt><dd>keeps only rows where the condition is true, not unknown</dd>
      <dt><code>col &lt;&gt; 'x'</code></dt><dd>skips NULL rows; add <code>OR col IS NULL</code></dd>
      <dt><code>COUNT(*)</code> / <code>COUNT(col)</code></dt><dd>all rows / non-NULL values</dd>
      <dt><code>COALESCE(a, b)</code></dt><dd>first non-NULL; <code>NULLIF(a, b)</code> makes NULL</dd>
      <dt>sort position</dt><dd>PostgreSQL NULLs last in ASC, MySQL first</dd>
      <dt><code>NOT IN</code></dt><dd>returns nothing if the list has a NULL</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/02-03-joins.md %}">Joins</a></h3>
    <dl>
      <dt><code>JOIN ... ON</code></dt><dd>inner: only rows with a match</dd>
      <dt><code>LEFT JOIN</code></dt><dd>keep all left rows, NULLs when no match</dd>
      <dt>anti-join</dt><dd><code>LEFT JOIN ... WHERE r.id IS NULL</code></dd>
      <dt>filter on the right side</dt><dd>in <code>ON</code> to keep left rows, in <code>WHERE</code> it makes an inner join</dd>
      <dt>parent to children</dt><dd>repeats the parent: use <code>COUNT(DISTINCT id)</code></dd>
      <dt><code>FULL JOIN</code></dt><dd>PostgreSQL only; MySQL needs <code>UNION</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/02-04-grouping.md %}">Grouping</a></h3>
    <dl>
      <dt><code>GROUP BY k</code></dt><dd>one row per key; other columns must be aggregated</dd>
      <dt><code>WHERE</code> / <code>HAVING</code></dt><dd>filter rows before / groups after</dd>
      <dt><code>COUNT(o.id)</code></dt><dd>after a left join, so empty groups show 0</dd>
      <dt><code>SUM(CASE WHEN c THEN 1 ELSE 0 END)</code></dt><dd>count a subset, both engines</dd>
      <dt><code>string_agg</code> / <code>GROUP_CONCAT</code></dt><dd>values in one string (MySQL cuts at 1024 bytes)</dd>
      <dt><code>ROUND(AVG(x), 2)</code></dt><dd>same output in both engines</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/02-05-subqueries.md %}">Subqueries</a></h3>
    <dl>
      <dt><code>x &gt; (SELECT AVG(..))</code></dt><dd>one value; two rows is an error</dd>
      <dt><code>x IN (SELECT ..)</code></dt><dd>membership in a list</dd>
      <dt><code>EXISTS (SELECT 1 ..)</code></dt><dd>is there a related row</dd>
      <dt><code>NOT EXISTS</code></dt><dd>the safe "has no row" test</dd>
      <dt><code>FROM (SELECT ..) AS t</code></dt><dd>derived table; the alias is required in MySQL</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/02-06-ctes.md %}">CTEs</a></h3>
    <dl>
      <dt><code>WITH a AS (..), b AS (..)</code></dt><dd>named steps; later ones use earlier ones</dd>
      <dt><code>WITH RECURSIVE</code></dt><dd>anchor <code>UNION ALL</code> step; stops on no rows</dd>
      <dt>runaway recursion</dt><dd>MySQL stops at 1000 (<code>cte_max_recursion_depth</code>), PostgreSQL does not</dd>
      <dt>calendar</dt><dd><code>d + 1</code> in PostgreSQL, <code>d + INTERVAL 1 DAY</code> in MySQL</dd>
      <dt><code>MATERIALIZED</code></dt><dd>PostgreSQL only: compute once, or <code>NOT MATERIALIZED</code> to merge</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/02-07-windows.md %}">Windows</a></h3>
    <dl>
      <dt><code>OVER (PARTITION BY g ORDER BY x)</code></dt><dd>per-group calculation, rows kept</dd>
      <dt><code>ROW_NUMBER()</code> in a subquery</dt><dd>filter <code>rn = 1</code> outside; windows are not allowed in <code>WHERE</code></dd>
      <dt><code>RANK</code> / <code>DENSE_RANK</code></dt><dd>ties share a number, with / without gaps</dd>
      <dt><code>SUM(x) OVER (ORDER BY k, id)</code></dt><dd>running total; end the sort with a unique column</dd>
      <dt><code>SUM(x) OVER ()</code></dt><dd>share of the total</dd>
      <dt><code>LAG(x)</code> / <code>LEAD(x)</code></dt><dd>previous / next row, NULL at the edge</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/02-08-everyday-queries.md %}">Everyday queries</a></h3>
    <dl>
      <dt>top N</dt><dd><code>ORDER BY m DESC, id LIMIT N</code></dd>
      <dt>newest per group</dt><dd><code>ROW_NUMBER</code>; PostgreSQL <code>DISTINCT ON</code></dd>
      <dt>per day</dt><dd><code>::date</code> or <code>date_trunc</code> / <code>DATE()</code> or <code>DATE_FORMAT</code></dd>
      <dt>duplicates</dt><dd><code>GROUP BY k HAVING COUNT(*) &gt; 1</code></dd>
      <dt>paging</dt><dd><code>WHERE id &gt; last ORDER BY id LIMIT n</code>, not <code>OFFSET</code></dd>
      <dt>time limit</dt><dd><code>SET statement_timeout</code> / <code>MAX_EXECUTION_TIME</code></dd>
    </dl>
  </section>
</div>

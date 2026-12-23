---
title: "Cheat sheet"
order: 7
level: relational-basics
summary: "Section 1 on one page: keys, names, connections, psql and mysql commands, and the shop schema."
topics: ["cheat sheet"]
---

## Relational basics on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/01-01-tables-and-keys.md %}">Tables &amp; keys</a></h3>
    <dl>
      <dt>primary key</dt><dd>identifies a row; unique, never <code>NULL</code></dd>
      <dt>foreign key</dt><dd>value must exist in the parent table</dd>
      <dt><code>UNIQUE</code> / <code>CHECK</code></dt><dd>no repeats / expression must not be false</dd>
      <dt><code>ON DELETE CASCADE</code></dt><dd>deleting the parent deletes the children; default is refuse</dd>
      <dt>ids</dt><dd>identity and <code>AUTO_INCREMENT</code> leave gaps; never repair them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/01-02-names-and-places.md %}">Names &amp; places</a></h3>
    <dl>
      <dt>PostgreSQL</dt><dd>cluster, database, schema, table; one database per connection</dd>
      <dt>MySQL</dt><dd>instance, database, table; <code>schema</code> = <code>database</code></dd>
      <dt><code>SHOW search_path</code></dt><dd>schemas searched for plain names; default <code>"$user", public</code></dd>
      <dt><code>shop.orders</code></dt><dd>works from any MySQL connection, not in PostgreSQL</dd>
      <dt><code>current_database()</code></dt><dd>where am I; MySQL: <code>SELECT DATABASE()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/01-03-connecting.md %}">Connecting</a></h3>
    <dl>
      <dt><code>psql -h H -p 5432 -U U -d DB</code></dt><dd>the four values; <code>-w</code> never prompts</dd>
      <dt><code>mysql -h H -P 3306 -u U -p DB</code></dt><dd><code>-p</code> alone prompts</dd>
      <dt><code>-h localhost</code> (mysql)</dt><dd>Unix socket; <code>-h 127.0.0.1</code> is TCP</dd>
      <dt><code>postgresql://U@H:5432/DB?sslmode=require</code></dt><dd>libpq URI; quote it in the shell</dd>
      <dt><code>~/.pgpass</code></dt><dd><code>host:port:db:user:password</code>, mode 0600</dd>
      <dt><code>~/.my.cnf</code></dt><dd><code>[client]</code> for all tools, <code>[mysql]</code> for <code>database</code></dd>
      <dt><code>pg_isready</code> / <code>mysqladmin ping</code></dt><dd>is the server up</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/01-04-psql-daily.md %}">psql</a></h3>
    <dl>
      <dt><code>\l</code> <code>\c db</code> <code>\dn</code></dt><dd>databases, switch, schemas</dd>
      <dt><code>\dt+</code> <code>\d t</code> <code>\d+ t</code></dt><dd>tables with size, one table, more detail</dd>
      <dt><code>\du</code> <code>\conninfo</code></dt><dd>roles, current connection</dd>
      <dt><code>\x</code> <code>\timing</code></dt><dd>vertical output, query time</dd>
      <dt><code>\i file</code></dt><dd>run a file</dd>
      <dt><code>-X -At -c "SQL"</code></dt><dd>bare values for scripts</dd>
      <dt><code>-v ON_ERROR_STOP=1</code></dt><dd>stop at the first error; exit status 3</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/01-05-mysql-daily.md %}">mysql</a></h3>
    <dl>
      <dt><code>SHOW DATABASES</code> <code>USE db</code></dt><dd>list, switch</dd>
      <dt><code>SHOW TABLES</code> <code>DESCRIBE t</code></dt><dd>tables, columns</dd>
      <dt><code>SHOW CREATE TABLE t\G</code></dt><dd>the full definition</dd>
      <dt><code>SOURCE file</code></dt><dd>run a file</dd>
      <dt><code>status</code> <code>\s</code></dt><dd>version, user, socket or TCP</dd>
      <dt><code>-e</code> <code>-N -B</code> <code>-t</code></dt><dd>run one statement, bare values, force table</dd>
      <dt><code>--safe-updates</code></dt><dd>no <code>UPDATE</code> or <code>DELETE</code> without a key in <code>WHERE</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/01-06-the-shop-schema.md %}">The shop schema</a></h3>
    <dl>
      <dt>tables</dt><dd><code>customers</code>, <code>products</code>, <code>orders</code>, <code>order_items</code></dd>
      <dt>keys</dt><dd><code>orders.customer_id</code>, <code>order_items(order_id, product_id)</code></dd>
      <dt>rows</dt><dd>8 customers, 6 products, 14 orders, 25 order lines</dd>
      <dt><code>psql -f shop-pg.sql</code></dt><dd>drops and recreates <code>shop</code> in PostgreSQL</dd>
      <dt><code>mysql &lt; shop-my.sql</code></dt><dd>the same in MySQL</dd>
    </dl>
  </section>
</div>

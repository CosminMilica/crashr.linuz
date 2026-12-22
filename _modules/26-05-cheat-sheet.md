---
title: "Cheat sheet"
order: 5
level: concurrency
summary: "Section 26 on one page: races, locks, deadlocks and contention."
topics: ["cheat sheet"]
---

## Concurrency on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/26-01-races.md %}">Races</a></h3>
    <dl>
      <dt>critical region</dt><dd>code that touches shared data and must run as a unit</dd>
      <dt>race</dt><dd>result depends on who is faster</dd>
      <dt><code>i++</code></dt><dd>load, add, store: two CPUs can lose one increment</dd>
      <dt>check then act</dt><dd>the usual shape of a race: the data changes in between</dd>
      <dt>one variable</dt><dd>an atomic instruction (<code>atomic_inc()</code>) is enough</dd>
      <dt>more than one</dt><dd>you need a lock</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/26-02-locks.md %}">Locks</a></h3>
    <dl>
      <dt>lock</dt><dd>advisory: everyone must agree to take it</dd>
      <dt>protects</dt><dd>data, not code: say which lock guards which field</dd>
      <dt>five sources</dt><dd>interrupts, softirqs, preemption, sleeping, SMP</dd>
      <dt>interrupt-safe</dt><dd>correct if an interrupt handler also runs</dd>
      <dt>SMP-safe</dt><dd>correct on several CPUs at once</dd>
      <dt>preempt-safe</dt><dd>correct if forced off the CPU halfway</dd>
      <dt>private data</dt><dd>stack or unpublished objects need no lock</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/26-03-deadlocks.md %}">Deadlocks</a></h3>
    <dl>
      <dt>self-deadlock</dt><dd>taking a lock you hold: Linux locks are not recursive</dd>
      <dt>ABBA</dt><dd>task 0 holds A wants B, task 1 holds B wants A</dd>
      <dt>rules</dt><dd>one lock order, no double acquire, keep it simple</dd>
      <dt>lockdep</dt><dd><code>CONFIG_PROVE_LOCKING</code>: learns lock-class order, warns before the hang</dd>
      <dt><code>lockdep_assert_held()</code></dt><dd>checks that the caller holds the lock</dd>
      <dt>files</dt><dd><code>/proc/lockdep</code>, <code>/proc/lockdep_stats</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/26-04-contention.md %}">Contention</a></h3>
    <dl>
      <dt>contention</dt><dd>a lock wanted while held: CPUs queue</dd>
      <dt>coarse / fine</dt><dd>easy but slow / fast but harder and deadlock-prone</dd>
      <dt>BKL</dt><dd>the extreme coarse lock; gone since 2.6.39</dd>
      <dt>avoid the lock</dt><dd>per-CPU data, RCU, atomics, shorter regions</dd>
      <dt><code>/proc/lock_stat</code></dt><dd>needs <code>CONFIG_LOCK_STAT</code></dd>
      <dt><code>perf lock contention</code></dt><dd>who waits, for which lock, how long</dd>
    </dl>
  </section>
</div>

---
title: "Cheat sheet"
order: 12
level: locking
summary: "Section 27 on one page: atomics, bit ops, spin locks, rwlocks, semaphores, mutexes, completions, seqlocks, per-CPU data, barriers and RCU."
topics: ["cheat sheet"]
---

## Locking on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-01-atomics.md %}">Atomics</a></h3>
    <dl>
      <dt><code>atomic_t</code> / <code>atomic64_t</code></dt><dd>an integer you change without a lock</dd>
      <dt><code>atomic_inc</code>, <code>atomic_add</code></dt><dd>no return value: relaxed ordering</dd>
      <dt><code>atomic_inc_return</code></dt><dd>returns a value: fully ordered</dd>
      <dt><code>_relaxed</code> / <code>_acquire</code> / <code>_release</code></dt><dd>weaker orderings, when you know you need them</dd>
      <dt><code>try_cmpxchg</code></dt><dd>compare-and-swap loop for anything custom</dd>
      <dt><code>refcount_t</code></dt><dd>reference counts: saturates and warns instead of wrapping</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-02-atomic-bits.md %}">Atomic bits</a></h3>
    <dl>
      <dt><code>set_bit</code> / <code>clear_bit</code></dt><dd>atomic, on any bit of a bitmap</dd>
      <dt><code>test_and_set_bit</code></dt><dd>atomic, returns the old value</dd>
      <dt><code>__set_bit</code></dt><dd>non-atomic: only when you already hold a lock</dd>
      <dt><code>find_first_bit</code></dt><dd>search a bitmap</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-03-spin-locks.md %}">Spin locks</a></h3>
    <dl>
      <dt><code>spin_lock</code></dt><dd>process context only, data never touched by interrupts</dd>
      <dt><code>spin_lock_bh</code></dt><dd>data shared with softirqs</dd>
      <dt><code>spin_lock_irqsave</code></dt><dd>data shared with an interrupt handler</dd>
      <dt>rules</dt><dd>hold briefly, never sleep, never take it twice</dd>
      <dt>PREEMPT_RT</dt><dd><code>spinlock_t</code> sleeps; <code>raw_spinlock_t</code> still spins</dd>
      <dt><code>guard(spinlock)(&amp;l)</code></dt><dd>unlocks automatically at end of scope</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-04-reader-writer-spin-locks.md %}">Reader-writer spin locks</a></h3>
    <dl>
      <dt><code>read_lock</code> / <code>write_lock</code></dt><dd>many readers or one writer</dd>
      <dt>queued rwlock</dt><dd>writers are not starved by new readers</dd>
      <dt>no upgrade</dt><dd>a reader can't turn into a writer</dd>
      <dt>new code</dt><dd>usually RCU or a seqlock instead</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-05-semaphores.md %}">Semaphores</a></h3>
    <dl>
      <dt><code>down</code> / <code>up</code></dt><dd>counting lock that sleeps</dd>
      <dt><code>down_interruptible</code>, <code>down_killable</code></dt><dd>give up on a signal</dd>
      <dt><code>down_trylock</code></dt><dd>returns 0 on success</dd>
      <dt><code>rw_semaphore</code></dt><dd><code>down_read</code> / <code>down_write</code> / <code>downgrade_write</code></dd>
      <dt><code>mmap_lock</code></dt><dd>the best-known rwsem, plus per-VMA locks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-06-mutexes.md %}">Mutexes</a></h3>
    <dl>
      <dt><code>mutex_lock</code> / <code>mutex_unlock</code></dt><dd>the default sleeping lock</dd>
      <dt>rules</dt><dd>owner unlocks, no recursion, no interrupt context</dd>
      <dt>spins first</dt><dd>while the owner runs on another CPU</dd>
      <dt><code>scoped_guard(mutex, &amp;m)</code></dt><dd>lock for one block</dd>
      <dt>BKL</dt><dd>gone; no global kernel lock remains</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-07-completions.md %}">Completions</a></h3>
    <dl>
      <dt><code>DECLARE_COMPLETION_ONSTACK</code></dt><dd>one event to wait for</dd>
      <dt><code>wait_for_completion</code></dt><dd>sleep until it happens; <code>_timeout</code>, <code>_interruptible</code></dd>
      <dt><code>complete</code> / <code>complete_all</code></dt><dd>wake one waiter / all waiters</dd>
      <dt>user</dt><dd><code>vfork()</code> waits on one</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-08-seqlocks.md %}">Seqlocks</a></h3>
    <dl>
      <dt>idea</dt><dd>writer bumps a counter; readers retry if it moved</dd>
      <dt><code>write_seqlock</code></dt><dd>writer side of <code>seqlock_t</code></dd>
      <dt><code>read_seqbegin</code> / <code>read_seqretry</code></dt><dd>reader loop, never blocks the writer</dd>
      <dt><code>seqcount_spinlock_t</code></dt><dd>a counter tied to the lock its writers hold</dd>
      <dt>users</dt><dd>timekeeping, <code>jiffies_64</code> on 32-bit</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-09-preemption-and-per-cpu.md %}">Preemption &amp; per-CPU</a></h3>
    <dl>
      <dt><code>preempt_disable</code> / <code>preempt_enable</code></dt><dd>stay on this CPU, nobody preempts you</dd>
      <dt><code>get_cpu</code> / <code>put_cpu</code></dt><dd>CPU number with preemption off</dd>
      <dt><code>DEFINE_PER_CPU</code></dt><dd>one copy of a variable per CPU</dd>
      <dt><code>this_cpu_inc</code></dt><dd>update your CPU's copy safely</dd>
      <dt><code>local_lock_t</code></dt><dd>protects per-CPU data, also on PREEMPT_RT</dd>
      <dt><code>migrate_disable</code></dt><dd>stay on this CPU but stay preemptible</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-10-barriers.md %}">Barriers</a></h3>
    <dl>
      <dt><code>READ_ONCE</code> / <code>WRITE_ONCE</code></dt><dd>stop the compiler tearing or caching a shared access</dd>
      <dt><code>barrier()</code></dt><dd>compiler-only barrier</dd>
      <dt><code>smp_mb</code>, <code>smp_rmb</code>, <code>smp_wmb</code></dt><dd>CPU ordering between processors</dd>
      <dt><code>smp_store_release</code> / <code>smp_load_acquire</code></dt><dd>publish data, then read it safely</dd>
      <dt>memory model</dt><dd><code>tools/memory-model/</code>, <code>Documentation/memory-barriers.txt</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/27-11-rcu.md %}">RCU</a></h3>
    <dl>
      <dt><code>rcu_read_lock</code> / <code>rcu_read_unlock</code></dt><dd>reader side: almost free, never blocks</dd>
      <dt><code>rcu_dereference</code></dt><dd>read an RCU-protected pointer</dd>
      <dt><code>rcu_assign_pointer</code></dt><dd>publish a new copy</dd>
      <dt><code>synchronize_rcu</code> / <code>call_rcu</code></dt><dd>wait for, or defer past, a grace period</dd>
      <dt><code>kfree_rcu</code></dt><dd>free the old copy after the grace period</dd>
      <dt>use it for</dt><dd>read-mostly data: routes, file tables, lists</dd>
    </dl>
  </section>
</div>

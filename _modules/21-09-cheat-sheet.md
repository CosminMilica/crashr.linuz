---
title: "Cheat sheet"
order: 9
level: scheduling
summary: "Section 21 on one page: priorities, classes, EEVDF, wait queues, preemption, real time and the scheduler system calls."
topics: ["cheat sheet"]
---

## Scheduling on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/21-01-multitasking.md %}">Multitasking</a></h3>
    <dl>
      <dt>preemptive</dt><dd>the scheduler takes the CPU back; tasks don't have to yield</dd>
      <dt>timeline</dt><dd>O(1) 2.6.0, CFS 2.6.23, deadline 3.14, EEVDF 6.6, sched_ext and PREEMPT_RT 6.12</dd>
      <dt><code>kernel/sched/</code></dt><dd><code>core.c</code>, <code>fair.c</code>, <code>rt.c</code>, <code>deadline.c</code>, <code>ext/</code>, <code>wait.c</code></dd>
      <dt><code>procs_running</code></dt><dd>runnable tasks now, in <code>/proc/stat</code></dd>
      <dt><code>vmstat 1</code></dt><dd><code>r</code> runnable, <code>cs</code> switches per second</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/21-02-policy.md %}">Policy</a></h3>
    <dl>
      <dt><code>p-&gt;prio</code></dt><dd>lower wins: -1 deadline, 0 to 98 rt, 100 to 139 normal</dd>
      <dt>rt</dt><dd>prio = 99 − rt_priority</dd>
      <dt>nice</dt><dd>prio = 120 + nice</dd>
      <dt>weight</dt><dd><code>sched_prio_to_weight[]</code>: nice 0 = 1024, ×1.25 per step, ~10% CPU</dd>
      <dt><code>SCHED_IDLE</code></dt><dd>weight 3</dd>
      <dt>share</dt><dd>w / W of the CPU; only nice differences matter</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/21-03-classes.md %}">Classes</a></h3>
    <dl>
      <dt>order</dt><dd>stop, deadline, rt, fair, ext, idle</dd>
      <dt><code>struct sched_class</code></dt><dd><code>enqueue_task</code>, <code>dequeue_task</code>, <code>pick_task</code>, <code>wakeup_preempt</code>, <code>task_tick</code></dd>
      <dt><code>__pick_next_task()</code></dt><dd>fast path for fair, else <code>for_each_active_class()</code></dd>
      <dt><code>struct rq</code></dt><dd>one per CPU: <code>cfs</code>, <code>rt</code>, <code>dl</code>, <code>scx</code>, <code>curr</code>; <code>cpu_rq(cpu)</code></dd>
      <dt><code>ps -eLo cls</code></dt><dd><code>TS</code> fair, <code>FF</code>/<code>RR</code> rt, <code>DLN</code>, <code>IDL</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/21-04-eevdf.md %}">EEVDF</a></h3>
    <dl>
      <dt><code>vruntime</code></dt><dd>runtime × 1024 / weight, updated by <code>update_curr()</code></dd>
      <dt>V</dt><dd><code>avg_vruntime()</code>: weighted average of queued tasks</dd>
      <dt>eligible</dt><dd>lag = w(V − v) ≥ 0</dd>
      <dt>deadline</dt><dd>vruntime + slice × 1024 / weight; earliest eligible runs</dd>
      <dt>base slice</dt><dd>0.7 ms × (1 + log₂ CPUs≤8), 2.8 ms max; debugfs <code>sched/base_slice_ns</code></dd>
      <dt>tree</dt><dd>sorted by deadline, augmented with <code>min_vruntime</code>; <code>pick_eevdf()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %}">Sleep &amp; wake</a></h3>
    <dl>
      <dt><code>wait_event*()</code></dt><dd>sleep until a condition is true; <code>_interruptible</code>, <code>_killable</code>, <code>_timeout</code></dd>
      <dt>by hand</dt><dd><code>prepare_to_wait()</code>, check, <code>schedule()</code>, loop, <code>finish_wait()</code></dd>
      <dt><code>wake_up()</code></dt><dd>set the condition first; exclusive waiters wake one at a time</dd>
      <dt><code>try_to_wake_up()</code></dt><dd>pick a CPU, <code>enqueue_task()</code>, <code>wakeup_preempt()</code></dd>
      <dt><code>wchan</code></dt><dd>where a task sleeps: <code>ps -o wchan:20</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/21-06-preemption.md %}">Preemption</a></h3>
    <dl>
      <dt>flags</dt><dd><code>TIF_NEED_RESCHED</code>, <code>TIF_NEED_RESCHED_LAZY</code></dd>
      <dt>user</dt><dd><code>exit_to_user_mode_loop()</code>, every model</dd>
      <dt>kernel</dt><dd>irq exit or <code>preempt_enable()</code> with <code>preempt_count</code> 0</dd>
      <dt>models</dt><dd>full or lazy (default) on main arches; <code>preempt=</code></dd>
      <dt>see it</dt><dd><code>uname -v</code>; debugfs <code>sched/preempt</code></dd>
      <dt><code>context_switch()</code></dt><dd><code>switch_mm_irqs_off()</code>, then <code>switch_to()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/21-07-real-time.md %}">Real time</a></h3>
    <dl>
      <dt><code>SCHED_FIFO</code></dt><dd>runs until it blocks or something higher arrives</dd>
      <dt><code>SCHED_RR</code></dt><dd>FIFO plus a 100 ms slice among equals</dd>
      <dt><code>SCHED_DEADLINE</code></dt><dd>runtime ≤ deadline ≤ period; EDF + CBS; <code>EBUSY</code> if it doesn't fit</dd>
      <dt>fair server</dt><dd>50 ms per 1 s for normal tasks under RT load; <code>debug/sched/fair_server/</code></dd>
      <dt>PREEMPT_RT</dt><dd>sleeping spinlocks, threaded IRQs, in mainline since 6.12</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/21-08-scheduler-syscalls.md %}">Syscalls &amp; tools</a></h3>
    <dl>
      <dt><code>nice</code>, <code>renice</code></dt><dd><code>setpriority()</code> → <code>static_prio</code></dd>
      <dt><code>chrt</code></dt><dd><code>sched_setscheduler()</code>, or <code>sched_setattr()</code> for <code>-d</code></dd>
      <dt><code>taskset</code></dt><dd><code>sched_setaffinity()</code> → <code>cpus_mask</code></dd>
      <dt><code>sched_yield()</code></dt><dd>avoid: wait for the event instead</dd>
      <dt>sched_ext</dt><dd>BPF scheduler; <code>/sys/kernel/sched_ext/state</code>, <code>SysRq-S</code> to drop it</dd>
      <dt><code>/proc/PID/sched</code></dt><dd><code>se.vruntime</code>, <code>se.slice</code>, <code>prio</code>, switches</dd>
    </dl>
  </section>
</div>

---
title: "Cheat sheet"
order: 6
level: deferred-work
summary: "Section 25 on one page: top and bottom halves, softirqs, tasklets, work queues and how to choose."
topics: ["cheat sheet"]
---

## Deferred work on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/25-01-why-defer.md %}">Why defer</a></h3>
    <dl>
      <dt>top half</dt><dd>runs now, IRQ masked: touch hardware, nothing else</dd>
      <dt>bottom half</dt><dd>the rest, later, interrupts on</dd>
      <dt>softirq context</dt><dd>softirq, tasklet, BH workqueue: cannot sleep</dd>
      <dt>thread context</dt><dd>workqueue, threaded IRQ: may sleep</dd>
      <dt>gone</dt><dd>the old BH list and task queues</dd>
      <dt>files</dt><dd><code>kernel/softirq.c</code>, <code>kernel/workqueue.c</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/25-02-softirqs.md %}">Softirqs</a></h3>
    <dl>
      <dt>list</dt><dd>10 fixed slots, <code>HI_SOFTIRQ</code> … <code>RCU_SOFTIRQ</code></dd>
      <dt><code>raise_softirq(nr)</code></dt><dd>mark pending on this CPU</dd>
      <dt><code>open_softirq()</code></dt><dd>fill a slot at boot</dd>
      <dt>runs at</dt><dd><code>irq_exit()</code>, <code>local_bh_enable()</code>, <code>ksoftirqd/N</code></dd>
      <dt>limits</dt><dd>2 ms or 10 restarts, then <code>ksoftirqd</code></dd>
      <dt><code>/proc/softirqs</code></dt><dd>per-CPU counters per vector</dd>
      <dt>PREEMPT_RT</dt><dd>runs in a thread, not at irq exit</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/25-03-tasklets.md %}">Tasklets</a></h3>
    <dl>
      <dt>built on</dt><dd><code>HI_SOFTIRQ</code> and <code>TASKLET_SOFTIRQ</code></dd>
      <dt>rule</dt><dd>one instance on one CPU at a time</dd>
      <dt>API</dt><dd><code>tasklet_setup</code>, <code>tasklet_schedule</code>, <code>tasklet_kill</code>, <code>from_tasklet</code></dd>
      <dt>status</dt><dd>deprecated</dd>
      <dt>replacement</dt><dd><code>queue_work(system_bh_wq, &amp;w)</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/25-04-work-queues.md %}">Work queues</a></h3>
    <dl>
      <dt>item</dt><dd><code>struct work_struct</code>, <code>INIT_WORK()</code></dd>
      <dt>queue</dt><dd><code>schedule_work()</code>, <code>queue_work()</code>, delayed variants</dd>
      <dt>stop</dt><dd><code>flush_work()</code>, <code>cancel_work_sync()</code></dd>
      <dt>flags</dt><dd><code>WQ_UNBOUND</code>, <code>WQ_HIGHPRI</code>, <code>WQ_MEM_RECLAIM</code>, <code>WQ_BH</code></dd>
      <dt>threads</dt><dd>shared pools; <code>kworker/1:2H</code>, <code>kworker/u8:3</code></dd>
      <dt>sysfs</dt><dd><code>/sys/devices/virtual/workqueue/</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/25-05-choosing.md %}">Choosing</a></h3>
    <dl>
      <dt>can sleep</dt><dd>workqueue, or threaded IRQ for one line</dd>
      <dt>cannot sleep</dt><dd>BH workqueue (softirq only in core code)</dd>
      <dt>default</dt><dd>workqueue</dd>
      <dt>process vs BH</dt><dd><code>spin_lock_bh()</code> on the process side</dd>
      <dt>BH vs hard IRQ</dt><dd><code>spin_lock_irqsave()</code></dd>
      <dt><code>local_bh_disable()</code></dt><dd>counter, this CPU only</dd>
    </dl>
  </section>
</div>

---
title: "Cheat sheet"
order: 8
level: interrupts
summary: "Section 24 on one page: IRQ lines and controllers, handlers, request_irq and threaded IRQs, interrupt context, the path, and interrupt control."
topics: ["cheat sheet"]
---

## Interrupts on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/24-01-interrupts.md %}">Interrupts</a></h3>
    <dl>
      <dt>interrupt</dt><dd>asynchronous, from a device or CPU</dd>
      <dt>exception</dt><dd>synchronous, from the running instruction</dd>
      <dt>controller</dt><dd>x86: local APIC + I/O APIC; arm64: GIC</dd>
      <dt>vector</dt><dd>number that picks the handler (IDT on x86)</dd>
      <dt>MSI-X</dt><dd>device writes a message; one IRQ per queue</dd>
      <dt>code</dt><dd><code>kernel/irq/</code>, <code>drivers/irqchip/</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/24-02-handlers.md %}">Handlers</a></h3>
    <dl>
      <dt><code>irq_handler_t</code></dt><dd><code>irqreturn_t fn(int irq, void *dev_id)</code></dd>
      <dt><code>IRQ_NONE</code></dt><dd>not my device</dd>
      <dt><code>IRQ_HANDLED</code></dt><dd>mine, done</dd>
      <dt><code>IRQ_WAKE_THREAD</code></dt><dd>mine, wake the thread</dd>
      <dt>top half</dt><dd>urgent part, in the handler</dd>
      <dt>bottom half</dt><dd>deferred part (section 25)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/24-03-registering.md %}">Registering</a></h3>
    <dl>
      <dt><code>request_irq()</code></dt><dd>register; may sleep; <code>free_irq()</code> to remove</dd>
      <dt><code>devm_request_irq()</code></dt><dd>freed automatically on unbind</dd>
      <dt><code>request_threaded_irq()</code></dt><dd>hard handler plus <code>thread_fn</code></dd>
      <dt><code>IRQF_SHARED</code></dt><dd>needs a unique <code>dev_id</code></dd>
      <dt><code>IRQF_ONESHOT</code></dt><dd>keep masked until the thread is done</dd>
      <dt><code>irq/N-name</code></dt><dd>the kernel thread, SCHED_FIFO 50</dd>
      <dt><code>threadirqs</code></dt><dd>boot option: thread everything</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/24-04-writing-one.md %}">Writing one</a></h3>
    <dl>
      <dt>1</dt><dd>read the device status register</dd>
      <dt>2</dt><dd>not set? <code>return IRQ_NONE</code></dd>
      <dt>3</dt><dd>acknowledge the device</dd>
      <dt>4</dt><dd>do the minimum, <code>return IRQ_HANDLED</code></dd>
      <dt>example</dt><dd><code>drivers/rtc/rtc-pl031.c</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/24-05-interrupt-context.md %}">Interrupt context</a></h3>
    <dl>
      <dt>no sleeping</dt><dd>no mutex, no <code>GFP_KERNEL</code>, no user copies</dd>
      <dt><code>current</code></dt><dd>the interrupted task, unrelated</dd>
      <dt>stack</dt><dd>per CPU: 16 KiB on x86-64 and arm64</dd>
      <dt><code>in_hardirq()</code></dt><dd>inside a handler</dd>
      <dt><code>in_task()</code></dt><dd>ordinary process context</dd>
      <dt><code>in_interrupt()</code></dt><dd>deprecated, avoid</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/24-06-the-path.md %}">The path</a></h3>
    <dl>
      <dt>x86-64</dt><dd><code>common_interrupt</code> → <code>vector_irq[]</code> → <code>irq_desc</code></dd>
      <dt>then</dt><dd><code>desc-&gt;handle_irq</code> → <code>handle_irq_event()</code> → action</dd>
      <dt>flow handlers</dt><dd><code>handle_fasteoi_irq</code>, <code>handle_edge_irq</code>, <code>handle_level_irq</code></dd>
      <dt><code>/proc/interrupts</code></dt><dd>counts per CPU, controller, name</dd>
      <dt>affinity</dt><dd><code>/proc/irq/N/smp_affinity_list</code></dd>
      <dt>managed</dt><dd><code>PCI_IRQ_AFFINITY</code>: kernel spreads queues</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/24-07-interrupt-control.md %}">Interrupt control</a></h3>
    <dl>
      <dt><code>local_irq_save(f)</code></dt><dd>this CPU off, remember state</dd>
      <dt><code>local_irq_restore(f)</code></dt><dd>back to the saved state</dd>
      <dt><code>disable_irq(n)</code></dt><dd>one line, waits for handlers; may sleep</dd>
      <dt><code>disable_irq_nosync(n)</code></dt><dd>one line, no wait</dd>
      <dt><code>synchronize_irq(n)</code></dt><dd>wait for running handlers</dd>
      <dt><code>irqs_disabled()</code></dt><dd>are they off here?</dd>
    </dl>
  </section>
</div>

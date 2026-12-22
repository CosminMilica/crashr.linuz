---
title: "Cheat sheet"
order: 8
level: processes
summary: "Section 20 on one page: task_struct, states, the process tree, fork, threads, kernel threads and exit."
topics: ["cheat sheet"]
---

## Processes on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/20-01-processes-and-threads.md %}">Processes &amp; threads</a></h3>
    <dl>
      <dt>process</dt><dd>a running program plus its resources</dd>
      <dt>thread</dt><dd>a task that shares those resources with other tasks</dd>
      <dt>task</dt><dd>what the scheduler runs: one per thread, one per kernel thread</dd>
      <dt>life cycle</dt><dd><code>clone</code> → <code>execve</code> → <code>exit_group</code> → zombie → parent's <code>wait4</code></dd>
      <dt><code>/proc/PID/</code></dt><dd><code>status</code>, <code>maps</code>, <code>fd/</code>, <code>ns/</code>, <code>task/</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/20-02-task-struct.md %}">task_struct</a></h3>
    <dl>
      <dt><code>task_struct</code></dt><dd>one per task, <code>include/linux/sched.h</code>, slab cache <code>task_struct</code></dd>
      <dt><code>thread_info</code></dt><dd>first field of <code>task_struct</code>, not on the stack</dd>
      <dt><code>current</code></dt><dd>x86-64: per-CPU <code>current_task</code>; arm64: <code>sp_el0</code></dd>
      <dt><code>pid</code> / <code>tgid</code></dt><dd>thread ID / process ID</dd>
      <dt><code>for_each_process(p)</code></dt><dd>walk the task list from <code>init_task</code></dd>
      <dt><code>pid_max</code></dt><dd>default 32768 or 1024 per CPU; up to 4194304</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/20-03-task-states.md %}">Task states</a></h3>
    <dl>
      <dt><code>R</code> <code>S</code> <code>D</code></dt><dd>runnable, interruptible sleep, uninterruptible sleep</dd>
      <dt><code>I</code> <code>T</code> <code>t</code></dt><dd><code>TASK_IDLE</code>, stopped, stopped by a debugger</dd>
      <dt><code>Z</code> <code>X</code></dt><dd><code>EXIT_ZOMBIE</code>, <code>EXIT_DEAD</code> (in <code>exit_state</code>)</dd>
      <dt><code>TASK_KILLABLE</code></dt><dd>like <code>D</code>, but <code>SIGKILL</code> still works</dd>
      <dt><code>set_current_state()</code></dt><dd>set state, then check condition, then <code>schedule()</code></dd>
      <dt><code>fs/proc/array.c</code></dt><dd>maps state bits to the letters</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/20-04-family-tree.md %}">Family tree</a></h3>
    <dl>
      <dt>PID 0 / 1 / 2</dt><dd><code>swapper</code> (idle) / init / <code>kthreadd</code></dd>
      <dt><code>real_parent</code></dt><dd>creator or adopter; <code>parent</code> differs while traced</dd>
      <dt><code>children</code>, <code>sibling</code></dt><dd><code>list_head</code> links, read with <code>list_for_each_entry()</code></dd>
      <dt><code>container_of()</code></dt><dd>from an embedded link back to its struct</dd>
      <dt>orphans go to</dt><dd>another thread, then nearest subreaper, then the namespace's PID 1</dd>
      <dt><code>PR_SET_CHILD_SUBREAPER</code></dt><dd><code>prctl()</code> to adopt orphaned descendants</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/20-05-fork.md %}">fork &amp; copy-on-write</a></h3>
    <dl>
      <dt><code>kernel_clone()</code></dt><dd>behind <code>fork</code>, <code>vfork</code>, <code>clone</code>, <code>clone3</code> (was <code>do_fork()</code>)</dd>
      <dt><code>copy_process()</code></dt><dd>dup task, check limits, <code>sched_fork</code>, <code>copy_*</code>, <code>alloc_pid</code>, link in</dd>
      <dt><code>wake_up_new_task()</code></dt><dd>child becomes runnable</dd>
      <dt>copy-on-write</dt><dd>copy page tables now, pages on first write</dd>
      <dt><code>vfork()</code></dt><dd>child borrows the parent's memory until <code>execve</code>/<code>_exit</code></dd>
      <dt><code>grep processes /proc/stat</code></dt><dd>forks since boot</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/20-06-threads-and-kthreads.md %}">Threads &amp; kthreads</a></h3>
    <dl>
      <dt>thread flags</dt><dd><code>CLONE_VM</code>, <code>_FS</code>, <code>_FILES</code>, <code>_SIGHAND</code>, <code>_THREAD</code></dd>
      <dt><code>getpid()</code> / <code>gettid()</code></dt><dd><code>tgid</code> / <code>pid</code></dd>
      <dt><code>exit_group()</code></dt><dd>ends every thread of the process</dd>
      <dt>kernel thread</dt><dd><code>mm == NULL</code>, <code>PF_KTHREAD</code>, <code>[name]</code> in <code>ps</code></dd>
      <dt><code>kthread_run()</code></dt><dd>create via <code>kthreadd</code> and start</dd>
      <dt><code>kthread_stop()</code></dt><dd>pairs with a <code>kthread_should_stop()</code> loop</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/20-07-exit-and-reaping.md %}">Exit &amp; reaping</a></h3>
    <dl>
      <dt><code>do_exit()</code></dt><dd><code>PF_EXITING</code>, drop mm, files, fs, then <code>exit_notify()</code></dd>
      <dt>zombie</dt><dd><code>task_struct</code> + exit status; no memory, no stack</dd>
      <dt><code>wait4()</code> / <code>waitid()</code></dt><dd>read the status, then <code>release_task()</code></dd>
      <dt>autoreap</dt><dd><code>SIGCHLD</code> ignored, or a non-leader thread</dd>
      <dt><code>pidfd_open()</code></dt><dd>a handle that never points to a reused PID</dd>
      <dt><code>waitid(P_PIDFD)</code></dt><dd>reap through a pidfd; <code>poll()</code> to see the exit</dd>
    </dl>
  </section>
</div>

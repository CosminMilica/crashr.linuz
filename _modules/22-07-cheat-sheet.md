---
title: "Cheat sheet"
order: 7
level: system-calls
summary: "Section 22 on one page: syscall numbers, the entry path, writing and wiring a handler, alternatives and seccomp."
topics: ["cheat sheet"]
---

## System calls on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/22-01-the-doorway.md %}">The doorway</a></h3>
    <dl>
      <dt>syscall</dt><dd>the one deliberate way from user space into the kernel</dd>
      <dt>API vs syscall</dt><dd><code>printf()</code> may make no call; <code>fork()</code> is <code>clone</code></dd>
      <dt><code>man 2</code> / <code>man 3</code></dt><dd>system calls / library functions</dd>
      <dt>-4095 to -1</dt><dd>raw error; libc returns -1 and sets <code>errno</code></dd>
      <dt><code>[vdso]</code></dt><dd><code>clock_gettime()</code>, <code>getcpu()</code> without entering the kernel</dd>
      <dt><code>strace -e trace=openat</code></dt><dd>watch selected calls</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/22-02-syscall-numbers.md %}">Syscall numbers</a></h3>
    <dl>
      <dt>number = ABI</dt><dd>never changed, never reused</dd>
      <dt><code>sys_ni_syscall()</code></dt><dd>fills holes, returns <code>-ENOSYS</code></dd>
      <dt><code>syscall_64.tbl</code></dt><dd>x86-64 table, <code>arch/x86/entry/syscalls/</code></dd>
      <dt><code>scripts/syscall.tbl</code></dt><dd>shared table of arm64, riscv and other new architectures</dd>
      <dt>since 424</dt><dd>new calls get the same number everywhere</dd>
      <dt><code>ausyscall</code></dt><dd>number to name and back, any architecture</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/22-03-crossing-over.md %}">Crossing over</a></h3>
    <dl>
      <dt><code>syscall</code> / <code>svc #0</code></dt><dd>the entry instruction on x86-64 / arm64</dd>
      <dt>x86-64 registers</dt><dd>number <code>rax</code>; args <code>rdi rsi rdx r10 r8 r9</code>; result <code>rax</code></dd>
      <dt>arm64 registers</dt><dd>number <code>x8</code>; args <code>x0</code> to <code>x5</code>; result <code>x0</code></dd>
      <dt><code>entry_SYSCALL_64</code></dt><dd>saves <code>pt_regs</code>, KPTI switch, kernel stack</dd>
      <dt><code>do_syscall_64()</code></dt><dd>entry work (seccomp, ptrace, tracing), then <code>x64_sys_call()</code></dd>
      <dt>fewer crossings</dt><dd>vDSO, bigger and batched calls, <code>mmap()</code>, io_uring</dd>
      <dt><code>/proc/PID/syscall</code></dt><dd>the call a task is in now</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/22-04-handlers-and-checks.md %}">Handlers &amp; checks</a></h3>
    <dl>
      <dt><code>SYSCALL_DEFINEn</code></dt><dd>defines a handler with n (0 to 6) arguments</dd>
      <dt><code>__x64_sys_*</code></dt><dd>generated stub that unpacks <code>pt_regs</code></dd>
      <dt><code>__user</code></dt><dd>pointer into user memory; never dereference it</dd>
      <dt><code>copy_from_user()</code></dt><dd>and <code>copy_to_user()</code>: return bytes not copied</dd>
      <dt><code>get_user()</code></dt><dd>and <code>put_user()</code>: one value, 0 or <code>-EFAULT</code></dd>
      <dt><code>capable()</code></dt><dd><code>ns_capable()</code> for namespace-aware checks</dd>
      <dt><code>copy_struct_from_user()</code></dt><dd>struct + size, for calls that grow</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/22-05-wiring-it-in.md %}">Wiring it in</a></h3>
    <dl>
      <dt>process context</dt><dd><code>current</code> is the caller; may sleep; reentrant</dd>
      <dt><code>-ERESTARTSYS</code></dt><dd>signal arrived: restart with <code>SA_RESTART</code>, else <code>EINTR</code></dd>
      <dt><code>syscalls.h</code></dt><dd>add the prototype in <code>include/linux/</code></dd>
      <dt><code>COND_SYSCALL()</code></dt><dd><code>-ENOSYS</code> stub in <code>kernel/sys_ni.c</code></dd>
      <dt>tables</dt><dd>one line per architecture, same number</dd>
      <dt><code>syscall(SYS_x, ...)</code></dt><dd>call by number from C, no wrapper needed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/22-06-think-twice.md %}">Think twice</a></h3>
    <dl>
      <dt>forever</dt><dd>a syscall is ABI on every architecture, can't be a module</dd>
      <dt>instead</dt><dd>device file + <code>ioctl()</code>, fd objects, sysfs, <code>fcntl()</code>/<code>prctl()</code></dd>
      <dt>also</dt><dd>netlink, BPF hooks, io_uring opcodes</dd>
      <dt><code>adding-syscalls.rst</code></dt><dd>the checklist, in <code>Documentation/process/</code></dd>
      <dt>seccomp mode 2</dt><dd>BPF filter on number and raw args, inherited, permanent</dd>
      <dt><code>Seccomp:</code></dt><dd>in <code>/proc/PID/status</code>: 0 off, 2 filtered</dd>
    </dl>
  </section>
</div>

---
title: "Cheat sheet"
order: 7
level: kernel-source
summary: "Section 19 on one page: getting, reading, building and booting the source, and the rules of kernel code."
topics: ["cheat sheet"]
---

## Kernel source on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/19-01-getting-the-source.md %}">Getting the source</a></h3>
    <dl>
      <dt><code>git clone --depth 1</code></dt><dd>a quick mainline snapshot (<code>torvalds/linux.git</code>)</dd>
      <dt><code>stable/linux.git</code></dt><dd>one branch per stable and longterm release</dd>
      <dt><code>linux-7.4.tar.xz</code></dt><dd>release tarball; verify the plain tar with <code>.tar.sign</code></dd>
      <dt><code>patch-7.3.10.xz</code></dt><dd>applies to 7.3; the <code>incr/</code> patches go one step at a time</dd>
      <dt>release cycle</dt><dd>2-week merge window, weekly rcs, a release every 2 to 3 months</dd>
      <dt><code>~/linux</code></dt><dd>work as your user; root only to install</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/19-02-the-source-tree.md %}">The source tree</a></h3>
    <dl>
      <dt><code>arch/</code></dt><dd>per-CPU code and <code>&lt;asm/...&gt;</code> headers</dd>
      <dt><code>include/linux/</code></dt><dd>shared headers; <code>uapi/</code> is the user-space ABI</dd>
      <dt><code>kernel/ mm/ fs/</code></dt><dd>the core: scheduler, memory, VFS</dd>
      <dt><code>drivers/</code></dt><dd>half the tree</dd>
      <dt><code>git grep</code></dt><dd>fast search; try <code>SYSCALL_DEFINE</code> for syscalls</dd>
      <dt><code>get_maintainer.pl -f</code></dt><dd>who owns a file, from <code>MAINTAINERS</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/19-03-building.md %}">Building</a></h3>
    <dl>
      <dt><code>make defconfig</code></dt><dd>default config for the architecture</dd>
      <dt><code>make olddefconfig</code></dt><dd>update an old <code>.config</code>, new options get defaults</dd>
      <dt><code>make localmodconfig</code></dt><dd>keep only the modules loaded now</dd>
      <dt><code>make menuconfig</code></dt><dd>browse and change options</dd>
      <dt><code>make -j$(nproc)</code></dt><dd>image and modules; <code>V=1</code> full commands, <code>O=dir</code> output elsewhere, <code>LLVM=1</code> Clang</dd>
      <dt><code>modules_install install</code></dt><dd>as root: <code>/lib/modules</code>, <code>/boot</code>, initramfs, GRUB</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/19-04-your-lab.md %}">Your lab</a></h3>
    <dl>
      <dt>lab VM</dt><dd>disposable Linux VM, snapshot it; your own machine runs no test kernels</dd>
      <dt><code>vng --build</code></dt><dd>minimal VM config, then build</dd>
      <dt><code>vng</code></dt><dd>boot the new kernel with your files; <code>--user root</code> for a root shell</dd>
      <dt><code>vng -- CMD</code></dt><dd>boot, run one command as root, exit</dd>
      <dt><code>obj-m := hello.o</code></dt><dd>the whole Makefile of a module</dd>
      <dt><code>make -C ~/linux M=$PWD</code></dt><dd>build it against your tree; <code>insmod</code>, <code>dmesg</code>, <code>rmmod</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/19-05-kernel-c.md %}">Kernel C</a></h3>
    <dl>
      <dt>no libc</dt><dd><code>kmalloc()</code>, <code>strscpy()</code>, <code>kstrtol()</code>, <code>sort()</code> instead</dd>
      <dt><code>pr_info()</code></dt><dd>printk with a level; <code>pr_err()</code>, <code>pr_debug()</code>, <code>dev_err()</code></dd>
      <dt><code>-std=gnu11</code></dt><dd>C11 plus GNU extensions; GCC or Clang</dd>
      <dt><code>static inline</code></dt><dd>small hot helpers in headers, instead of macros</dd>
      <dt><code>unlikely(err)</code></dt><dd>branch hint for one-sided tests</dd>
      <dt>oops</dt><dd>kernel fault: task killed, kernel tainted, maybe panic; prefer <code>WARN_ON()</code> to <code>BUG()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/19-06-hard-limits.md %}">Hard limits</a></h3>
    <dl>
      <dt><code>kernel_fpu_begin()</code></dt><dd>only way to use the FPU; keep it short, <code>kernel_fpu_end()</code> after</dd>
      <dt><code>THREAD_SIZE</code></dt><dd>16 KiB on x86_64 and arm64, never grows</dd>
      <dt><code>VMAP_STACK</code></dt><dd>guard pages turn overflows into an oops</dd>
      <dt>concurrency</dt><dd>other CPUs, interrupts, preemption: lock shared data</dd>
      <dt>portability</dt><dd><code>u32</code>, <code>cpu_to_le32()</code>, <code>PAGE_SIZE</code>, <code>READ_ONCE()</code></dd>
      <dt><code>rust/</code></dt><dd>Rust support for drivers: <code>CONFIG_RUST</code>, <code>samples/rust/</code></dd>
    </dl>
  </section>
</div>

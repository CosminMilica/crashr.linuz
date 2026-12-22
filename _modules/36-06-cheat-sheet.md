---
title: "Cheat sheet"
order: 6
level: portability
summary: "Section 36 on one page: arch layers, types, alignment, byte order, and the time, page and ordering rules."
topics: ["cheat sheet"]
---

## Portability on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/36-01-portable-kernels.md %}">Portable kernels</a></h3>
    <dl>
      <dt>layers</dt><dd>generic code, then <code>&lt;asm/...&gt;</code>, then <code>arch/&lt;arch&gt;/</code> or <code>include/asm-generic/</code></dd>
      <dt><code>arch/</code></dt><dd>21 directories, including <code>um</code>; ia64 is gone</dd>
      <dt><code>generic-y</code></dt><dd>in <code>asm/Kbuild</code>: use the asm-generic header</dd>
      <dt>port provides</dt><dd>entry, task switch, MMU, user access, atomics, clocks, Kconfig</dd>
      <dt>rule</dt><dd>no <code>#ifdef CONFIG_X86</code> in generic code</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/36-02-types.md %}">Types</a></h3>
    <dl>
      <dt>ILP32 / LP64</dt><dd><code>long</code> and pointer are 32 or 64 bits; <code>int</code> is always 32</dd>
      <dt><code>unsigned long</code></dt><dd>holds a pointer; <code>BITS_PER_LONG</code></dd>
      <dt>opaque</dt><dd><code>pid_t</code>, <code>gfp_t</code>, <code>atomic_t</code>: use the API</dd>
      <dt>fixed width</dt><dd><code>u8</code> to <code>u64</code>; <code>__u32</code> in UAPI headers</dd>
      <dt><code>char</code></dt><dd>unsigned in kernel code (<code>-funsigned-char</code>)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/36-03-alignment.md %}">Alignment</a></h3>
    <dl>
      <dt>natural</dt><dd>address is a multiple of the size</dd>
      <dt><code>get_unaligned()</code></dt><dd>safe access at any address (<code>include/linux/unaligned.h</code>)</dd>
      <dt><code>__packed</code></dt><dd>no padding; slow on strict CPUs</dd>
      <dt><code>__aligned(n)</code></dt><dd>force alignment, e.g. cache line</dd>
      <dt>field order</dt><dd>big fields first; check with <code>pahole</code></dd>
      <dt>guard</dt><dd><code>static_assert()</code>, <code>BUILD_BUG_ON()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/36-04-byte-order.md %}">Byte order</a></h3>
    <dl>
      <dt>0x12345678</dt><dd>little: <code>78 56 34 12</code>; big: <code>12 34 56 78</code></dd>
      <dt>little</dt><dd>x86, arm64, riscv, loongarch</dd>
      <dt>big or either</dt><dd>s390, sparc, m68k; powerpc, mips, arm configurable</dd>
      <dt>convert</dt><dd><code>cpu_to_le32()</code>, <code>be16_to_cpu()</code>, ...</dd>
      <dt>types</dt><dd><code>__le32</code>, <code>__be32</code>; <code>make C=1</code> runs sparse</dd>
      <dt>network</dt><dd>big-endian: <code>htonl()</code>, <code>cpu_to_be32()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/36-05-time-pages-ordering.md %}">Time, pages &amp; ordering</a></h3>
    <dl>
      <dt>time</dt><dd><code>msecs_to_jiffies()</code>, <code>time_after()</code>; never ticks</dd>
      <dt>pages</dt><dd><code>PAGE_SIZE</code>, <code>PAGE_SHIFT</code>; arm64 4, 16 or 64 KiB</dd>
      <dt>ordering</dt><dd><code>smp_store_release()</code> / <code>smp_load_acquire()</code></dd>
      <dt><code>READ_ONCE()</code></dt><dd>stops the compiler only, not other CPUs</dd>
      <dt>always on</dt><dd>SMP, preemption, high memory</dd>
    </dl>
  </section>
</div>

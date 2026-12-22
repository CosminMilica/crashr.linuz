---
title: "Levels and layers"
order: 1
level: introduction
summary: "Linux as a stack of layers: hardware, kernel and user space, and why the split matters."
topics: ["abstraction", "kernel mode", "user mode"]
takeaways:
  - "Abstraction means ignoring a part's inner details and caring only what it does and how you use it."
  - "To debug, check layer by layer, like car, driving, road, then dig deeper only into the layer at fault."
  - "A Linux system has three levels: hardware at the bottom, the kernel in the middle, user space on top."
  - "Kernel mode reaches everything, so a kernel bug can crash the system; a user-mode crash kills only that process."
---

## 1. Why think in layers

The easiest way to understand an operating system is through **abstraction**: ignore the small details of a part and focus on what it does and how you use it.

Take a car. As a passenger you only need to know that it gets you somewhere, and how to open the door and fasten the seat belt. As the driver, that is not enough anymore. You need to know three things:

| Layer | What you need to know |
|---|---|
| The car | its size and what it can do |
| The controls | steering wheel, pedals, gears |
| The road | its condition and its rules |

### Layers help you find problems

Say the ride gets bumpy. Instead of checking everything at once, go layer by layer:

1. **The car?** It handles fine otherwise, so probably not.
2. **Your driving?** You are not doing anything unusual.
3. **The road?** Full of potholes. Found it.

Once you know which layer is at fault, you dig deeper into that layer only.

### Software is built the same way

Linux is made of **components** (also called subsystems, modules or packages). Whoever writes a component does not worry about how the others work inside. They only care what the other components offer and how to use them.

This module looks at the components of a Linux system from above: what each one does and how it fits into the whole. The details come in later sections.

> **Key idea:** to understand or debug a Linux system, first find the right layer, then dig into it.

## 2. Hardware, kernel and user processes

Components are easier to understand when they are organized. We group them into **levels** (or layers) by where they sit between you and the hardware. At the top are the programs you use, like a browser or a game. At the bottom is the hardware itself: bits in memory. The operating system fills most of the space in between.

A Linux system has three main levels:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">User processes</span><span class="stack-mode">user mode</span></div>
    <ul><li>Graphical user interface</li><li>Servers</li><li>Shell</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Linux kernel</span><span class="stack-mode">kernel mode</span></div>
    <ul><li>System calls</li><li>Process management</li><li>Memory management</li><li>Device drivers</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Hardware</span></div>
    <ul><li>Processor (CPU)</li><li>Main memory (RAM)</li><li>Disks</li><li>Network ports</li></ul>
  </div>
  <figcaption>The three levels of a Linux system</figcaption>
</figure>

From the bottom up:

- **Hardware** is the base: main memory, one or more CPUs that compute and read and write memory, and devices such as disks and network interfaces.
- **The kernel** is the core of the operating system. It is software that lives in memory and tells the CPU what to do next. It manages the hardware, especially memory, and sits between the hardware and every running program.
- **User space** is the top level: all the running programs (**processes**) that the kernel manages. They are called *user processes* even when nobody interacts with them directly. A web server, for example, is a user process.

## 3. Kernel mode and user mode

The kernel and user processes do not run with the same rights:

| | Kernel mode | User mode |
|---|---|---|
| Who runs in it | the kernel | user processes |
| Access | the whole CPU and all of memory | a small, safe part of memory and of CPU operations |
| Memory it can reach | **kernel space** | **user space** |
| If it crashes | it can take down the whole system | only that process dies, and the kernel cleans up |

That is why a crashed browser does not stop a computation that has been running in the background for days.

### "Harmless" has limits

In theory, a user process that goes wrong cannot seriously damage the rest of the system. In practice it depends on its **permissions**: a process with the right permissions can wipe a whole disk. Safeguards exist, and most processes are simply not allowed to do that.

> **Key idea:** the kernel can do anything, so a bug there can bring down everything. A user process is boxed in, so its crash usually stays its own.

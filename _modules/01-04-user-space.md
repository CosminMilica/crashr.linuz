---
title: "User space"
order: 4
level: introduction
summary: "Everything outside the kernel: your programs, libraries, services and the shell."
topics: ["processes", "libc", "services"]
takeaways:
  - "User space is the memory given to user processes, and it is where most of the real work happens."
  - "Roughly three levels: applications on top, utility services in the middle, small basic services at the bottom."
  - "A component usually uses others on its own level or below it."
  - "The layering is only a way to think: some programs skip syslog, and web servers fit both top and middle."
---

## 1. What runs in user space

The memory the kernel gives to user processes is called **user space**. Since a process is just a state (an image) in memory, "user space" also means all the running processes together. You will also hear the informal **userland**, which sometimes means the programs themselves.

Most of the real work on a Linux system happens in user space.

## 2. Layers inside user space

To the kernel, all processes are equal. To you, they do very different jobs, and they fall roughly into three levels:

| Level | What is there | Examples |
|---|---|---|
| **Applications** (top) | complex tasks that you control directly | user interface, web browser |
| **Utility services** (middle) | larger services | mail, printing, databases, a DNS caching server |
| **Basic services** (bottom) | small components that each do one simple task | network configuration, communication bus, logging |

Components use each other. A component usually uses others on the **same level or below**:

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 300" role="img" aria-label="User processes in three levels. Applications: user interface and web browser, which use each other. Utility services: a name caching server, used by the web browser. Basic services: network configuration, communication bus and diagnostic logging. The user interface uses all three basic services, the web browser uses the communication bus, and the name caching server uses the communication bus and diagnostic logging.">
    <defs>
      <marker id="layers-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker>
    </defs>
    <rect class="band" x="0" y="10" width="760" height="80" rx="10" />
    <rect class="band" x="0" y="110" width="760" height="80" rx="10" />
    <rect class="band" x="0" y="210" width="760" height="80" rx="10" />
    <text class="band-label" x="16" y="50">Applications</text>
    <text class="band-label" x="16" y="150">Utility services</text>
    <text class="band-label" x="16" y="250">Basic services</text>
    <path class="edge" d="M352 50H468" marker-start="url(#layers-head)" marker-end="url(#layers-head)" />
    <path class="edge" d="M235 70L240 228" marker-end="url(#layers-head)" />
    <path class="edge" d="M275 70L430 228" marker-end="url(#layers-head)" />
    <path class="edge" d="M315 70L615 228" marker-end="url(#layers-head)" />
    <path class="edge" d="M520 70L470 228" marker-end="url(#layers-head)" />
    <path class="edge" d="M590 70L620 128" marker-end="url(#layers-head)" />
    <path class="edge" d="M575 170L510 228" marker-end="url(#layers-head)" />
    <path class="edge" d="M670 170V228" marker-end="url(#layers-head)" />
    <g class="node node--proc"><rect x="200" y="30" width="150" height="40" rx="8" /><text x="275" y="50">User interface</text></g>
    <g class="node node--proc"><rect x="470" y="30" width="150" height="40" rx="8" /><text x="545" y="50">Web browser</text></g>
    <g class="node node--proc"><rect x="530" y="130" width="200" height="40" rx="8" /><text x="630" y="150">Name caching server</text></g>
    <g class="node node--proc"><rect x="150" y="230" width="190" height="40" rx="8" /><text x="245" y="250">Network configuration</text></g>
    <g class="node node--proc"><rect x="370" y="230" width="180" height="40" rx="8" /><text x="460" y="250">Communication bus</text></g>
    <g class="node node--proc"><rect x="575" y="230" width="170" height="40" rx="8" /><text x="660" y="250">Diagnostic logging</text></g>
  </svg>
  <figcaption>An arrow means one component uses another</figcaption>
</figure>

### There are no strict rules

The picture above is a simplification. In reality, user space has no rules:

- **Logging:** most programs send their log messages to the standard **syslog** service, but some do all their logging themselves.
- **Hard to place:** web and database servers do complex work, so they could sit at the top. But applications rely on them for work they don't want to do themselves, so they also fit in the middle.

> **Deeper:** how the kernel does this, in Part II: [The doorway]({{ site.baseurl }}{% link _modules/22-01-the-doorway.md %}).

> **Key idea:** user space is loosely layered, with small basic services at the bottom and the applications you use at the top. It is a way to think about it, not a rule the kernel enforces.

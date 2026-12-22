---
title: "When to change"
order: 2
level: user-environment
summary: "Good reasons to edit startup files, and why a wrapper script is often the better fix."
topics: ["wrapper script", "/etc/profile", "exec"]
takeaways:
  - "Edit startup files only for a better prompt, a setting that important local software needs, or to fix something broken."
  - "Yours run after the system-wide files in `/etc` (such as `/etc/profile`), so read what the system sets before overriding it."
  - "For one program's needs, a wrapper script in `/usr/local/bin` is cleaner than setting a variable for every shell."
  - "A wrapper sets its variable, then uses `exec` and `\"$@\"` to hand over to the real program; it needs `chmod 755`."
---

## Good reasons

Before you edit a startup file, ask whether you need to. These are good reasons:

| Reason | Example |
|---|---|
| you want a different prompt | shorter, or showing the current directory |
| important local software needs a setting | a tool in `/opt` that needs a variable to run |
| the files you have are broken | errors at login, a missing path |

If everything on your distribution works, go carefully. Your files run **after** the system-wide ones in `/etc` (such as `/etc/profile` and the scripts in `/etc/profile.d/`), and the defaults often depend on each other. Read what the system already sets before you override it.

## Try a wrapper script first

Say a program in `/opt/tool` only runs when `TOOL_HOME` is set. You could set it in every user's startup file, but then it is set for every program, in every shell, forever. A **wrapper script** sets it only for that one program:

```
#!/bin/sh
# /usr/local/bin/tool: run the real tool with its settings
export TOOL_HOME=/opt/tool
exec /opt/tool/bin/tool "$@"
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="Typing tool finds the wrapper /usr/local/bin/tool through PATH. The wrapper sets its variables and execs the real program /opt/tool/bin/tool.">
    <defs><marker id="when-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M91 55H209" marker-end="url(#when-head)" />
    <path class="edge" d="M411 55H541" marker-end="url(#when-head)" />
    <text class="edge-label" x="150" y="25">found in PATH</text>
    <text class="edge-label" x="476" y="25">sets vars, exec</text>
    <g class="node node--proc"><rect x="1" y="35" width="90" height="40" rx="8" /><text x="46" y="55">tool</text></g>
    <g class="node node--call"><rect x="211" y="35" width="200" height="40" rx="8" /><text x="311" y="55">/usr/local/bin/tool</text></g>
    <g class="node node--ok"><rect x="543" y="35" width="215" height="40" rx="8" /><text x="650" y="55">/opt/tool/bin/tool</text></g>
  </svg>
  <figcaption>The setting exists only for the program that needs it</figcaption>
</figure>

| Part | Why |
|---|---|
| `/usr/local/bin` | already in everyone's [PATH]({{ site.baseurl }}{% link _modules/02-09-path.md %}), so nobody edits a startup file |
| `exec` | the wrapper replaces itself with the real program instead of waiting for it |
| `"$@"` | passes every argument through unchanged |

The script needs `chmod 755` to run (see [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %})). For a program that needs nothing extra, a symbolic link in `/usr/local/bin` is even simpler.

> **Key idea:** change startup files for the prompt, for critical local software, or to fix them. For one program's needs, a wrapper script in `/usr/local/bin` is cleaner than touching everyone's environment.

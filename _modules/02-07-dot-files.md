---
title: "Dot files"
order: 7
level: shell-basics
summary: "Hidden configuration files whose names start with a dot."
topics: [".bashrc", "ls -a", ".*"]
takeaways:
  - "Dot files, like `.bashrc` and `.ssh`, usually hold configuration and are only hidden by default, nothing more special."
  - "`ls` hides them and `ls -a` shows them; `*` skips them while `.*` matches them."
  - "`.*` also matches `.` and `..`, so commands can touch more than you meant."
  - "To match only real dot files, use `.[^.]*` or `.??*`."
---

## What they are

**Dot files** are files and directories whose names start with a `.`, such as `.bashrc` or the `.ssh` directory. They usually hold configuration.

Nothing about them is special to the system. Programs just hide them by default, so your home directory doesn't look like a mess:

| | Shows dot files? |
|---|---|
| `ls` | no |
| `ls -a` | yes |
| `*` | no |
| `.*` | yes |

```
$ cd
$ ls -a
```

## The .* trap

`.*` also matches `.` (the current directory) and `..` (the parent), which can make commands touch more than you meant. To match only real dot files, use:

```
.[^.]*
.??*
```

> **Key idea:** a leading dot only means "hidden by default". Use `ls -a` to see dot files, and be careful with `.*`.

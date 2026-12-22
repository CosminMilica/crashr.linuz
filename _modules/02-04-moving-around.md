---
title: "Moving around"
order: 4
level: shell-basics
summary: "Paths, cd, mkdir, rmdir and shell globbing with * and ?."
topics: ["paths", "cd", "mkdir", "globs"]
takeaways:
  - "An absolute path starts with `/`; a relative one starts from the current directory, with `.`, `..` and `~` as shortcuts."
  - "`rmdir` removes only empty directories, while `rm -r` removes a directory and everything in it."
  - "Never combine `rm -r` with a glob like `*`, and read the command twice, especially as root."
  - "`cd` is built into the shell because a child process cannot change its parent's working directory."
  - "The shell expands globs before the command runs, and `*` matches every file while `*.*` needs a dot."
---

## Paths

Everything starts at `/`, the **root directory**. Directories are separated with `/` (never `\`).

| Path | Meaning |
|---|---|
| `/usr/lib` | **absolute** path: starts with `/` |
| `lib/X11` | **relative** path: starts from the current directory |
| `.` | the current directory |
| `..` | the parent directory |
| `~` | your home directory |

If you are in `/usr/lib`:

```
/
└── usr          ..         (parent)
    ├── bin      ../bin
    └── lib      .          (you are here)
        └── X11  ./X11, or just X11
```

## cd, mkdir, rmdir

| Command | What it does |
|---|---|
| `cd dir` | changes the shell's **current working directory** |
| `cd` | goes back to your home directory |
| `mkdir dir` | creates a directory |
| `rmdir dir` | removes a directory, only if it is empty |
| `rm -r dir` | removes a directory **and everything in it** |

> **Note:** `rm -r` is one of the few commands that can do serious damage, especially as root. Never combine it with a glob like `*`, and read the command twice before pressing Enter.

`cd` is built into the shell. It couldn't be a separate program: a child process can't change its parent's working directory.

## Globbing

The shell can match file names with simple patterns, called **globs** (wildcards):

| Glob | Matches | Example |
|---|---|---|
| `*` | any number of characters | `at*`, `*at`, `*at*` |
| `?` | exactly one character | `b?at` matches `boat` and `brat` |
| `'*'` | a literal `*`, no matching | `echo '*'` |

```
$ echo *
```

The shell **expands** globs into matching file names *before* running the command. If nothing matches, bash passes the pattern through unchanged.

> **Note:** to match every file, use `*`, not `*.*`. In Unix, `*.*` only matches names that contain a dot, and most files don't have an extension.

> **Key idea:** paths are absolute (from `/`) or relative (from where you are). Globs are expanded by the shell, not by the command you run.

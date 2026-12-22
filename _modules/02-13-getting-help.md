---
title: "Getting help"
order: 13
level: shell-basics
summary: "man pages and their sections, --help, info and /usr/share/doc."
topics: ["man", "man -k", "--help", "info"]
takeaways:
  - "`man` pages are reference, not tutorials: they list options but do not say which ones matter."
  - "`man -k word` searches by keyword when you do not know a command's name."
  - "`ping(8)` means section 8; pick a section with `man 5 passwd` to read the file, not the command."
  - "For a quick reminder use `command --help`, and try `info` or `/usr/share/doc` for more detail."
---

## man

```
$ man ls
```

**Manual pages** are reference documentation, not tutorials. They list options systematically but don't tell you which ones matter. Use them to look things up.

Don't know the command's name? Search by keyword:

```
$ man -k sort
sort (1)   - sort lines of text files
comm (1)   - compare two sorted files line by line
```

## Sections

Pages are grouped in numbered sections. `ping(8)` means the `ping` page in section 8.

| Section | Contents |
|---|---|
| 1 | user commands |
| 2 | system calls |
| 3 | programming library functions |
| 4 | device interfaces and drivers |
| 5 | file formats (configuration files) |
| 6 | games |
| 7 | conventions, encodings, misc |
| 8 | system commands and servers |

When a name exists in several sections, `man` shows the first one. Pick a section explicitly:

```
$ man 5 passwd    # the /etc/passwd file, not the passwd command
```

## Other places to look

| Where | When |
|---|---|
| `command --help` or `-h` | quick reminder of a command's options |
| `info command` | GNU tools, often more detailed than man |
| `/usr/share/doc` | extra docs some packages install |

> **Key idea:** `man -k` finds the command, `man` explains it, and `--help` reminds you of its options.

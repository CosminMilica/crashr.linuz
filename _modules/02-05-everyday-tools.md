---
title: "Everyday tools"
order: 5
level: shell-basics
summary: "grep, less, pwd, diff, file, find, head, tail and sort."
topics: ["grep", "less", "find", "sort"]
takeaways:
  - "`grep` finds matching lines and `find` searches the tree live, while `locate` uses a fast index that can be stale."
  - "`grep -i` ignores case and `grep -v` prints the lines that do not match."
  - "In regular expressions `.` is one character and `.*` is any number, including none; globs use a different syntax."
  - "In `less`, Space and `b` page, `/word` searches, `n` repeats, `q` quits."
  - "Quote patterns for `find`, like `'*.c'`, so the shell does not expand them first."
---

## The toolbox

| Command | What it does | Example |
|---|---|---|
| `grep` | prints lines that match a pattern | `grep root /etc/passwd` |
| `less` | pages through long files or output | `less /usr/share/dict/words` |
| `pwd` | prints the current working directory | `pwd -P` |
| `diff` | shows the differences between two text files | `diff -u file1 file2` |
| `file` | guesses a file's format | `file mystery.bin` |
| `find` | searches a directory tree, live | `find dir -name file -print` |
| `locate` | searches a prebuilt index, fast but can be stale | `locate file` |
| `head` / `tail` | first or last 10 lines | `head -5 /etc/passwd` |
| `sort` | sorts lines | `sort -n` (numeric), `sort -r` (reverse) |

## grep

Run on several files, `grep` also prints which file each match came from:

```
$ grep root /etc/*
```

| Option | Meaning |
|---|---|
| `-i` | ignore case |
| `-v` | print lines that **don't** match |
| `-E` | extended patterns (same as `egrep`) |

`grep` understands **regular expressions**, which are more powerful than globs and use a different syntax:

| Regex | Matches |
|---|---|
| `.` | exactly one character |
| `.*` | any number of characters, including none |
| `.+` | one or more characters |

## less

| Key | Action |
|---|---|
| `Space` / `b` | next / previous screen |
| `/word` / `?word` | search forward / backward |
| `n` | next match |
| `q` | quit |

Its real power comes with a pipe, which sends one command's output into another:

```
$ grep ie /usr/share/dict/words | less
```

## Small notes

- `pwd` matters when your prompt hides the directory, and `pwd -P` shows the real path behind symbolic links.
- Use `diff -u` when you send a diff to someone: tools read that format more easily.
- Quote patterns for `find`, like `find . -name '*.c' -print`, so the shell doesn't expand them first.

> **Key idea:** `grep` finds lines, `find` finds files, `less` lets you read the result, and a pipe `|` connects them.

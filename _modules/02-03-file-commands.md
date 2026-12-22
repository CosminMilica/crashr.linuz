---
title: "File commands"
order: 3
level: shell-basics
summary: "ls, cp, mv, touch, rm and echo: the commands you will type every day."
topics: ["ls", "cp", "mv", "rm"]
takeaways:
  - "`ls`, `cp`, `mv`, `touch`, `rm` and `echo` cover most daily file work."
  - "`mv` both renames and moves, and `touch` creates an empty file or updates a timestamp."
  - "There is no recycle bin: a file removed with `rm` is gone unless you have a backup."
  - "Read `ls -l` left to right: mode, link count, owner, group, size, date, name."
---

## The six basics

| Command | What it does | Example |
|---|---|---|
| `ls` | lists a directory (the current one by default) | `ls -l`, `ls -F` |
| `cp` | copies files | `cp file1 file2`, `cp file1 file2 dir` |
| `mv` | renames or moves files | `mv file1 file2`, `mv file dir` |
| `touch` | creates an empty file, or updates the timestamp of an existing one | `touch file` |
| `rm` | deletes a file, usually for good | `rm file` |
| `echo` | prints its arguments | `echo Hello again.` |

`echo` is handy later for checking what the shell turns globs (`*`) and variables (`$HOME`) into.

> **Note:** there is no recycle bin. A file removed with `rm` is gone unless you have a backup.

## Reading ls -l

`ls -l` gives a long listing, one file per line:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>-rw-r--r--</code><small>mode</small></span>
    <span class="part part--plain"><code> 1 </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>juser</code><small>owner</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>users</code><small>group</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>6255</code><small>size</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>May 20 14:34</code><small>modified</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>country.c</code><small>name</small></span>
  </div>
</figure>

The mode is covered in [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %}). The `1` is the number of hard links to the file, which you can ignore for now.

> **Key idea:** `ls`, `cp`, `mv`, `touch`, `rm` and `echo` cover most daily file work. Read `ls -l` left to right: mode, owner, group, size, date, name.

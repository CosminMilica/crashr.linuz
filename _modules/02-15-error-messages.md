---
title: "Error messages"
order: 15
level: shell-basics
summary: "How to read a Unix error, and what the common ones mean."
topics: ["ENOENT", "Permission denied", "segfault"]
takeaways:
  - "Read an error left to right: program, file, then problem."
  - "Fix the first error first, because later ones are often fallout from it."
  - "A warning contains the word warning: something is off but the program keeps going."
  - "`No such file or directory` is the most common error, and `Permission denied` can also mean a missing execute bit."
  - "`Segmentation fault` means the program touched memory it should not have and the kernel killed it."
---

## Anatomy of an error

Unix errors usually tell you exactly what went wrong. Read them. Most have three parts:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>ls</code><small>program</small></span>
    <span class="part part--plain"><code>: cannot access </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>/dsafsda</code><small>the file</small></span>
    <span class="part part--plain"><code>: </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>No such file or directory</code><small>the problem</small></span>
  </div>
  <figcaption>"ls tried to open /dsafsda, but it doesn't exist"</figcaption>
</figure>

**Fix the first error first.** A program that can't find its config file may print a whole screen of errors after that one. Ignore them: create the missing file and try again.

> **Note:** a **warning** looks like an error but contains the word *warning*. Something is off, but the program keeps going.

## Common errors

Many of these come straight from the kernel, as the result of a failed system call.

| Message | What happened |
|---|---|
| `No such file or directory` | the file or directory doesn't exist. The most common one, also called `ENOENT` |
| `File exists` | you tried to create something that is already there, often a directory with a file's name |
| `Not a directory` | a path used a file as if it were a directory (`touch a/b` when `a` is a file) |
| `Is a directory` | you used a directory as if it were a file |
| `No space left on device` | the disk is full |
| `Permission denied` | you can't read, write or run it. Also happens when a file lacks the execute bit |
| `Operation not permitted` | usually: you tried to kill a process you don't own |
| `Segmentation fault`, `Bus error` | the program touched memory it shouldn't have, and the kernel killed it. Often bad input, rarely bad RAM |

> **Key idea:** read the error left to right (program, file, problem) and always deal with the first one before anything else.

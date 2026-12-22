---
title: "The shell"
order: 1
level: shell-basics
summary: "What a shell is, and why bash is the one you will use."
topics: ["shell", "sh", "bash"]
takeaways:
  - "A shell is a program that runs commands, and shell scripts are text files holding a list of them."
  - "Because you type the commands, you can see exactly what went wrong, fix it and run it again."
  - "`sh` is the original Bourne shell, and `bash` is its improved version, the default on most Linux distributions."
  - "Use bash for this course, and switch your account's shell with `chsh` if needed."
---

## What a shell does

A **shell** is a program that runs commands, like the ones you type in a terminal. A command can be another program or a feature built into the shell itself.

The shell is also a small programming environment. Unix tends to split work into small tools and use the shell to glue them together. Many important parts of the system are **shell scripts**: text files that contain a list of shell commands.

A nice side effect: when something goes wrong, you can see exactly what you typed, fix it and run it again.

## sh and bash

| Shell | What it is |
|---|---|
| `sh` | the **Bourne shell**, the original standard shell from Bell Labs. Every Unix system needs a version of it at `/bin/sh` |
| `bash` | the **Bourne-again shell**, an improved Bourne shell and the default on most Linux distributions. `/bin/sh` usually points to it |

Use bash for everything in this course. If your account has a different shell, you can switch with `chsh` (see [Password & shell]({{ site.baseurl }}{% link _modules/02-06-password-and-shell.md %})).

> **Key idea:** the shell is the program between you and the rest of the system. On Linux that is almost always bash, which also stands in for the classic `/bin/sh`.

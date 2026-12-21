---
title: "Password & shell"
order: 6
level: shell-basics
summary: "Change your password with passwd and your login shell with chsh."
topics: ["passwd", "chsh"]
---

## passwd

```
$ passwd
```

It asks for your current password, then the new one twice.

Length beats complexity: a long, nonsensical sentence that you can remember is a good password. Aim for 16 characters or more.

## chsh

```
$ chsh
```

Changes your login shell, for example to `zsh`, `ksh` or `tcsh`. This course assumes bash, so some examples may behave differently in another shell.

> **Key idea:** `passwd` for your password, `chsh` for your shell. Long passwords are better than clever ones.

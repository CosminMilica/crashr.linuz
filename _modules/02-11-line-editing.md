---
title: "Line editing"
order: 11
level: shell-basics
summary: "Control-key shortcuts for editing the command line."
topics: ["Ctrl-A", "Ctrl-E", "Ctrl-W"]
takeaways:
  - "`Ctrl-A` and `Ctrl-E` jump to the start and end of the line; `Ctrl-B` and `Ctrl-F` move one character."
  - "`Ctrl-P` and `Ctrl-N` walk through previous and next commands."
  - "`Ctrl-W` erases a word, `Ctrl-U` erases to line start, `Ctrl-K` erases to line end."
  - "`Ctrl-Y` pastes back what you just erased, and many other Unix programs use the same keys."
---

## Use the control keys

Arrow keys work for moving around the line and the command history, but the control keys are worth learning: many Unix programs use the same ones.

| Keys | Action |
|---|---|
| `Ctrl-B` / `Ctrl-F` | cursor left / right |
| `Ctrl-P` / `Ctrl-N` | previous / next command |
| `Ctrl-A` / `Ctrl-E` | start / end of the line |
| `Ctrl-W` | erase the previous word |
| `Ctrl-U` | erase from the cursor to the start of the line |
| `Ctrl-K` | erase from the cursor to the end of the line |
| `Ctrl-Y` | paste what you just erased |

> **Key idea:** `Ctrl-A`, `Ctrl-E`, `Ctrl-W` and `Ctrl-U` alone make you much faster at the prompt, and they work in many other programs too.

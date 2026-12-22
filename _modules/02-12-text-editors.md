---
title: "Text editors"
order: 12
level: shell-basics
summary: "Why you need a real editor, and how to choose between vi and Emacs."
topics: ["vi", "vim", "emacs"]
takeaways:
  - "Most of the system is configured through plain text files like those in `/etc`, so you need an editor you know well."
  - "vi is fast but has modes to learn (`vimtutor` helps); Emacs does almost anything but takes more typing."
  - "Emacs has a built-in tutorial: `Ctrl-H`, then `T`."
  - "vi runs inside the terminal using its stdin and stdout, while GUI editors open their own window."
---

## Why it matters

Most of the system is configured with plain text files, like the ones in `/etc`. You will edit them often, so you need an editor you know well and that won't damage files.

## vi or Emacs

The two standard Unix editors. Pick the one that matches how you work:

| | vi (vim) | Emacs |
|---|---|---|
| Strength | speed: it plays a bit like a video game | can do almost anything, with lots of built-in help |
| Cost | modes take some getting used to | more typing for its features |
| Where it runs | inside the terminal | its own window, or the terminal |
| Learn with | a vi book or `vimtutor` | the built-in tutorial: `Ctrl-H`, then `T` |

Simpler editors like `nano` are fine for a start, but if you tend to stick with your first tool, start with one of these two.

> **Note:** editors like vi run inside the terminal using its standard input and output. GUI editors open their own window, independent of the terminal.

> **Key idea:** learn one serious editor, vi or Emacs, well. You will use it on every system you touch.

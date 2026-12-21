---
title: "Special characters"
order: 10
level: shell-basics
summary: "The names and common uses of the symbols you will keep meeting."
topics: ["*", "|", "$", "~"]
---

## Names and uses

Knowing what to call these helps when you read docs or talk to other people:

| Char | Name | Used for |
|---|---|---|
| `*` | star, asterisk | globs, regular expressions |
| `.` | dot | current directory, separator in file and host names |
| `!` | bang | negation, command history |
| <code>&#124;</code> | pipe | connecting commands |
| `/` | slash | directory separator, search |
| `\` | backslash | literal characters, macros (never directories) |
| `$` | dollar | variables, end of line |
| `'` | single quote | literal strings |
| `` ` `` | backtick | command substitution |
| `"` | double quote | strings where variables still expand |
| `^` | caret | negation, start of line |
| `~` | tilde | home directory, negation |
| `#` | hash | comments |
| `[ ]` | square brackets | ranges |
| `{ }` | curly braces | blocks, ranges |
| `_` | underscore | a stand-in for spaces in names |

Control keys are often written with a caret: `^C` means `Ctrl-C`.

> **Key idea:** most of these symbols mean something to the shell. When one should be taken literally, quote it.

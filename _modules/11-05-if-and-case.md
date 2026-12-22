---
title: "if and case"
order: 5
level: shell-scripts
summary: "Branch on exit codes with if, test files, strings and numbers with [, chain with && and ||, and match patterns with case."
topics: ["if", "[ ]", "&& ||", "case"]
takeaways:
  - "`[` is an ordinary command (also `test`); `if` runs it and branches on its exit code, and any command can follow `if`."
  - "Spaces around `[`, `]` and `=` are required, and quote `\"$1\"` so an empty value does not break the test."
  - "`a && b` runs `b` if `a` succeeded, `a || b` runs it if `a` failed, and `!` negates; avoid `-a` and `-o`."
  - "`=` compares text and `-eq` compares numbers, so `[ 01 = 1 ]` is false but `[ 01 -eq 1 ]` is true."
  - "`case` matches one value against glob patterns; end each branch with `;;` and put `*)` last as the default."
---

## if runs a command

```sh
#!/bin/sh
if [ "$1" = hi ]; then
    echo 'The first argument was "hi"'
else
    echo "The first argument was \"$1\""
fi
```

Only `if`, `then`, `else` and `fi` are shell keywords. `[ "$1" = hi ]` is an ordinary **command**: a program called `[` (also known as `test`), usually built into the shell for speed. `if` runs it and looks at its [exit code]({{ site.baseurl }}{% link _modules/11-04-exit-status.md %}):

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 140" role="img" aria-label="if runs the command after it. Exit code 0 runs the then branch, any other code runs the else branch. Both continue after fi.">
    <defs><marker id="if-case-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M202 62L278 36" marker-end="url(#if-case-head)" />
    <path class="edge" d="M202 78L278 104" marker-end="url(#if-case-head)" />
    <path class="edge" d="M462 36L558 62" marker-end="url(#if-case-head)" />
    <path class="edge" d="M462 104L558 78" marker-end="url(#if-case-head)" />
    <text class="edge-label" x="232" y="34">0</text>
    <text class="edge-label" x="232" y="122">not 0</text>
    <g class="node node--proc"><rect x="1" y="50" width="200" height="40" rx="8" /><text x="101" y="70">run the command</text></g>
    <g class="node node--ok"><rect x="280" y="10" width="180" height="40" rx="8" /><text x="370" y="30">then ...</text></g>
    <g class="node node--muted"><rect x="280" y="90" width="180" height="40" rx="8" /><text x="370" y="110">else ...</text></g>
    <g class="node node--muted"><rect x="560" y="50" width="138" height="40" rx="8" /><text x="629" y="70">after fi</text></g>
  </svg>
  <figcaption>if doesn't test anything itself: it only reads an exit code</figcaption>
</figure>

| Watch out for | Why |
|---|---|
| spaces around `[`, `]` and `=` | they are separate arguments to a command. `["$1"=hi]` is one unknown word |
| `;` before `then` | ends the command. Without it, `then` becomes an argument to `[`. Or put `then` on its own line |
| quotes around `"$1"` | if `$1` is empty, `[ = hi ]` is a syntax error; `[ "" = hi ]` is simply false |

Any command can follow `if`, not only `[`:

```sh
if grep -q daemon /etc/passwd; then
    echo "The daemon user exists."
fi
```

## elif

```sh
if [ "$1" = hi ]; then
    echo "hi to you"
elif [ "$2" = bye ]; then
    echo "bye then"
else
    echo "neither"
fi
```

Only the first branch whose test succeeds runs: `./script hi bye` prints just `hi to you`. If you stack many `elif`s on one value, `case` (below) is usually cleaner.

## &&, || and !

| Form | Runs the second command when |
|---|---|
| `a && b` | `a` succeeded (code 0) |
| <code>a &#124;&#124; b</code> | `a` failed (nonzero) |
| `! a` | (no second command) flips `a`'s result |

The code of the whole line is the code of the last command that ran, so these work inside `if` too:

```sh
if [ "$1" = hi ] || [ "$1" = bye ]; then
    echo "a greeting: $1"
fi
mkdir -p backup && cp notes.txt backup/
```

Inside `[`, `!` negates a test: `[ ! -f "$f" ]`. `!=` is "not equal" for strings.

> **Note:** you may see `-a` and `-o` inside one `[ ]` for "and" and "or". They are obsolete and can misparse; use two tests joined by `&&` or `||` instead. Bash also has `[[ ]]` and `==`, which don't exist in plain `sh`.

## What [ can test

**Files.** A test on a symbolic link checks the file it points to, except `-h`.

| Test | True when the file |
|---|---|
| `-e f` | exists |
| `-f f` / `-d f` | is a regular file / a directory |
| `-h f` | is a symbolic link |
| `-b f` / `-c f` | is a block / character device |
| `-p f` / `-S f` | is a named pipe / a socket |
| `-s f` | is not empty |
| `-r f` / `-w f` / `-x f` | is readable / writable / executable by you |
| `-u f` / `-g f` / `-k f` | has the setuid / setgid / sticky bit |
| `a -nt b` / `a -ot b` | `a` is newer / older than `b` |
| `a -ef b` | `a` and `b` are the same file (same device and inode) |

**Strings.**

| Test | True when |
|---|---|
| `a = b` | the strings are equal |
| `a != b` | they differ |
| `-z "$s"` | `$s` is empty |
| `-n "$s"` | `$s` is not empty |

**Numbers.** `=` compares text, so `[ 01 = 1 ]` is false. For numbers use these, and `[ 01 -eq 1 ]` is true:

| Test | Means |
|---|---|
| `-eq` / `-ne` | equal / not equal |
| `-lt` / `-le` | less than / less or equal |
| `-gt` / `-ge` | greater than / greater or equal |

`man test` lists the rest.

## case

`case` matches one string against patterns. It runs no test command, so no exit codes are involved:

```sh
#!/bin/sh
case "$1" in
    bye)
        echo "Fine, bye."
        ;;
    hi|hello)
        echo "Nice to see you."
        ;;
    what*)
        echo "Whatever."
        ;;
    *)
        echo "Huh?"
        ;;
esac
```

| Part | Meaning |
|---|---|
| `pattern)` | a value to match. Globs work: `*`, `?`, `[abc]` |
| <code>a&#124;b)</code> | either pattern |
| `;;` | end of this branch: jump to `esac`. Don't leave it out |
| `*)` | the default, matches anything left. Put it last |

The first matching pattern wins; the rest are skipped.

> **Key idea:** `if` runs a command and branches on its exit code. `[` is just the command most often used there; `case` is the better tool for matching one value against many patterns.

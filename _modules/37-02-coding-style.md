---
title: "Coding style"
order: 2
level: community
summary: "The kernel's style rules in one table: tabs, line length, braces, naming, typedefs, comments, IS_ENABLED(), and the tools that check them."
topics: ["coding-style", "checkpatch", "clang-format", "kernel-doc"]
takeaways:
  - "Kernel style is one tab per level (8 columns), about 80 columns, and no typedefs unless the type is truly opaque."
  - "Never break a user-visible string across lines, so it stays greppable."
  - "In `.c` files use `IS_ENABLED(CONFIG_X)` instead of `#ifdef`, and use existing helpers such as `max()` and `ARRAY_SIZE()`."
  - "Kernel API functions get kernel-doc `/** */` blocks with `Context:` and `Return:`."
  - "Run `scripts/checkpatch.pl` on every patch; it warns past 100 columns even though 80 is preferred."
---

## One style, no debate

The kernel has one coding style, written down in `Documentation/process/coding-style.rst`. Reviewers will not argue about it: they will ask you to fix it. It matters less that the rules are perfect than that all of the code reads the same, so the next person can read yours without effort.

## The rules in one table

| Rule | What to do | Example |
|---|---|---|
| **Indent** | one tab per level, tabs are 8 columns wide; spaces only for aligning continued lines | `<tab>if (x)` |
| **Line length** | 80 columns preferred; break longer lines unless breaking hurts readability. Never break a user-visible string, so it stays greppable. `checkpatch.pl` warns only past 100 | `printk(KERN_INFO "...")` stays on one line |
| **Braces** | opening brace at the end of the line for `if`, `for`, `while`, `switch`; for functions it goes on its own line. Skip braces around a single statement, unless the other branch needs them | `if (a) {`, `} else {` |
| **Spacing** | a space after keywords (`if`, `for`, `while`), none after function names; spaces around binary operators, none after unary ones; no trailing whitespace | `if (a > b)`, `foo(a, b)`, `p->x` |
| **Names** | lowercase with underscores; short for locals (`i`, `tmp`), descriptive for globals; no CamelCase, no Hungarian prefixes | `count_active_users()` |
| **Typedefs** | avoid them; write `struct foo`. Allowed for opaque handles, or when the compiler's type really varies | `struct list_head *pos` |
| **Functions** | do one thing; fit on a screen or two; at most 5-10 local variables | |
| **Comments** | say what and why, not how; kernel API functions get kernel-doc `/** */` blocks | `/** foo - summary */` |
| **Conditionals** | in `.c` files use `IS_ENABLED()` instead of `#ifdef` blocks | `if (IS_ENABLED(CONFIG_NUMA))` |
| **Initializers** | name the fields (designated initializers) | `.open = foo_open,` |
| **Use what exists** | before writing a helper, look for one: `list_for_each_entry()`, `min()`, `kzalloc()`, `ARRAY_SIZE()` | |

> **Note:** the book says 80 columns. Today 80 is still the preferred width in `coding-style.rst`, but `scripts/checkpatch.pl` raises a warning only above 100 (`$max_line_length = 100`), and `.clang-format` still has `ColumnLimit: 80`. Aim for 80, accept a short line over it when it reads better.

## A before and after

The same code, wrong then right (simplified):

```c
/* wrong */
int GetMax(int a,int b){
    if(a>b){return a;}
    else return b;
}

/* right */
static int get_max(int a, int b)
{
	if (a > b)
		return a;
	return b;
}
```

Better still: use `max(a, b)` from `include/linux/minmax.h`.

## Comments and kernel-doc

A comment on an exported or widely used function starts with `/**` and describes its name, parameters and return value in a fixed shape. `tools/docs/kernel-doc` turns these blocks into the HTML API documentation (the format is in `Documentation/doc-guide/kernel-doc.rst`):

```c
/**
 * lookup_thing - find a thing by id
 * @id: the id to look for
 *
 * Context: process context, may sleep.
 * Return: the thing, or NULL if there is none.
 */
```

The style guide warns against boilerplate: a block that just repeats the function signature adds nothing.

## Tools that check for you

| Tool | What it does |
|---|---|
| `scripts/checkpatch.pl` | reads a patch (or file with `-f`) and reports `ERROR`, `WARNING` and, with `--strict`, `CHECK` items. `--fix-inplace` can fix simple ones |
| `.clang-format` | the tree's `clang-format` configuration, so `clang-format` can reformat a region the kernel way (see `Documentation/dev-tools/clang-format.rst`) |
| `scripts/Lindent` | older wrapper around `indent`, mentioned in the style guide |

Rules of thumb: run `checkpatch.pl` on every patch you send; do not reformat code you are not changing; and when a file follows another convention, match the file.

## Try it

In your clone from section 19 or in your lab VM. Make a toy patch that adds `drivers/char/toy.c` with the style mistakes from above and save it as `toy.patch`, then check it. checkpatch needs `--no-tree` here because the patch isn't a real commit in your tree:

```
$ ./scripts/checkpatch.pl --strict --no-tree toy.patch
ERROR: space required after that ',' (ctx:VxV)
#20: FILE: drivers/char/toy.c:4:
+int toy_add(int a,int b)

WARNING: please, no spaces at the start of a line
#22: FILE: drivers/char/toy.c:6:
+    if(a>b)$

ERROR: trailing whitespace
#24: FILE: drivers/char/toy.c:8:
+    return b;  $

total: 4 errors, 3 warnings, 0 checks, 8 lines checked
```

(The output is shortened.) List every kind of message it can print:

```
$ ./scripts/checkpatch.pl --list-types | head -4
#	Message type

1	ALLOC_ARRAY_ARGS
2	ALLOC_SIZEOF_STRUCT
```

> **Key idea:** kernel style is tabs of 8, about 80 columns, braces and spaces in one fixed way, no typedefs, kernel-doc for APIs and `IS_ENABLED()` instead of `#ifdef`. `checkpatch.pl` and `clang-format` check most of it before a human has to.

---
title: "Patches"
order: 5
level: building-software
summary: "Read a patch, pick the right directory and -p level, and apply or undo it with patch."
topics: ["patch", "diff -u", "-p1", ".rej"]
takeaways:
  - "A patch is `diff -u` output: `---` is the original file, `+++` the new one, and each `@@` starts a hunk of `-` and `+` lines."
  - "`-p1` strips the first path directory (`a/`, `b/`), so run `patch -p1 < fix.patch` from the top of the source tree."
  - "Add `--dry-run` first, and use `patch -R` to undo."
  - "`Hunk #2 FAILED` leaves a `.rej` file and means your source is not the version the patch was made for."
---

## What a patch is

Most fixes reach you as new releases or commits in the project's Git repository. Sometimes you get a **patch** instead: a text file listing the changes to make to the source. It is the output of `diff -u` (or `git diff`), so people also call it a *diff*.

```
--- a/src/net.c
+++ b/src/net.c
@@ -40,7 +40,7 @@ int connect_to(const char *host)
     struct addrinfo *res;
-    int timeout = 5;
+    int timeout = 30;
     int fd;
```

| Line starts with | Meaning |
|---|---|
| `---` | the original file |
| `+++` | the changed file |
| `@@` | a **hunk**: which lines of the file this block covers |
| `-` | line to remove |
| `+` | line to add |
| space | unchanged context, used to find the right spot |

One patch often changes many files. Search it for `---` to see them all.

## Where to stand

`patch` opens files by the paths in the `---`/`+++` lines, relative to your current directory. The `-p` option strips leading directories from those paths first:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>package-3.42/</code><small>-p1 strips this</small></span>
    <span class="part part--1"><code>src/file.c</code><small>left for patch to open</small></span>
  </div>
  <figcaption>With -p1, run patch from inside the package directory</figcaption>
</figure>

| Option | Strips | Run patch from |
|---|---|---|
| `-p0` | nothing | the directory that holds the paths as written |
| `-p1` | the first directory (`a/`, `b/`, `package-3.42/`) | the top of the source tree |
| `-p2` | the first two | one level deeper, rarely needed |

Patches made with Git always start their paths with `a/` and `b/`, so `-p1` from the top of the source tree is what you'll use most. `-p1` also helps when your directory has a different version number or name than the one in the patch.

## Apply it

Try it first, then apply it for real:

```
$ cd package-3.42
$ patch -p1 --dry-run < ../fix.patch
checking file src/net.c
$ patch -p1 < ../fix.patch
patching file src/net.c
```

`patch` reads the patch from standard input, hence the `<`. When it goes wrong:

| You see | Meaning |
|---|---|
| `can't find file to patch` and a `File to patch:` prompt | wrong directory or wrong `-p`. Press `Ctrl-C` and retry |
| `Hunk #2 FAILED` | your source doesn't match the one the patch was made for. Failed hunks are saved in `file.c.rej` |
| `Reversed (or previously applied) patch detected!` | the change is already there |

Undo a patch with `-R`:

```
$ patch -R -p1 < ../fix.patch
```

> **Note:** if many files fail, you are probably patching the wrong version. Get the version the patch was written for instead of fixing hunks by hand; a half-applied patch rarely compiles.

> **Deeper:** how the kernel does this, in Part II: [Writing a patch]({{ site.baseurl }}{% link _modules/37-04-writing-a-patch.md %}), [Sending it]({{ site.baseurl }}{% link _modules/37-05-sending-it.md %}).

> **Key idea:** look at the paths in the `---` lines, `cd` to where they start, strip the extra leading directories with `-p`, and use `--dry-run` before the real thing.

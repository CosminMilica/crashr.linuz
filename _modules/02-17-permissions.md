---
title: "Permissions"
order: 17
level: shell-basics
summary: "File modes, chmod, umask, and symbolic links."
topics: ["rwx", "chmod", "umask", "ln -s"]
takeaways:
  - "A mode is type plus user, group and other sets of `r`, `w`, `x`; `x` on a directory means you can enter it."
  - "`chmod` takes symbolic changes like `go-r` or digits where r=4, w=2, x=1; `644` is normal files and `755` programs."
  - "Setting `644` on a directory locks everyone out of its files, because directories need `x`."
  - "`umask 022` lets everyone read new files; `umask 077` keeps them private."
  - "`ln -s target linkname` makes a symbolic link; without `-s` you get a hard link, and a reversed order creates a mess."
---

## Reading a mode

Every file has a **mode**: its type plus three sets of permissions. `ls -l` shows it first:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>-</code><small>type</small></span>
    <span class="part part--1"><code>rw-</code><small>user</small></span>
    <span class="part part--2"><code>r--</code><small>group</small></span>
    <span class="part part--3"><code>r--</code><small>other</small></span>
  </div>
  <figcaption>The owner can read and write, everyone else can only read</figcaption>
</figure>

| Part | Meaning |
|---|---|
| type | `-` regular file, `d` directory, `l` symbolic link |
| user | the file's owner |
| group | members of the file's group (see yours with `groups`) |
| other | everyone else, also called "world" |

Each set has three slots, also called **bits**:

| Bit | On a file | On a directory |
|---|---|---|
| `r` | read it | list its contents |
| `w` | change it | create and remove files in it |
| `x` | run it as a program | access files inside it |
| `-` | not granted | not granted |

An `s` instead of `x` in the user set means **setuid**: the program runs as its owner, not as you. `passwd` uses this to run as root so it can update the password file.

## chmod

Symbolic: pick who (`u`, `g`, `o`), then `+` or `-`, then which bit.

```
$ chmod go+r file     # group and other can read
$ chmod go-r file     # ...and can't anymore
```

Absolute: one digit per set, adding `r`=4, `w`=2, `x`=1. Just remember the common ones:

| Mode | Means | Used for |
|---|---|---|
| `644` | `rw-r--r--` | normal files |
| `600` | `rw-------` | private files |
| `755` | `rwxr-xr-x` | programs, directories |
| `700` | `rwx------` | private programs and directories |
| `711` | `rwx--x--x` | directories others can pass through |

> **Note:** directories need `x` to be usable. A classic mistake is setting `644` on a directory and locking everyone, including yourself, out of its files.

**umask** sets the default permissions for files you create: `umask 022` lets everyone read them, `umask 077` keeps them private.

## Symbolic links

A **symbolic link** is a file that points to another path, like a shortcut:

```
lrwxrwxrwx 1 ruser users 11 Feb 27 13:52 somedir -> /home/origdir
```

```
$ ln -s target linkname
```

| Watch out for | Why |
|---|---|
| broken links | the target may not exist; then the link "doesn't exist" either, even though `ls` shows it |
| argument order | `ln -s linkname target` (reversed) can create a link inside a directory, pointing to itself |
| editing through a link | you may change the original when you thought you had a copy |
| forgetting `-s` | without it, `ln` makes a **hard link**: a second real name for the same file data |

Despite the traps, links are very useful: when a program expects a file in one place and it lives in another, a link fixes it without making a copy.

> **Deeper:** how the kernel does this, in Part II: [Inodes]({{ site.baseurl }}{% link _modules/30-05-inodes.md %}).

> **Key idea:** read a mode as type + user + group + other, each with `r`, `w`, `x`. Change it with `chmod`, and remember that directories need `x`.

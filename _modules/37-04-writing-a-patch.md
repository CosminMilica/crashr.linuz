---
title: "Writing a patch"
order: 4
level: community
summary: "One logical change per patch, the commit message that maintainers expect, the tags and what they mean, and the rules for AI coding assistants."
topics: ["commit message", "Signed-off-by", "Fixes", "coding-assistants"]
takeaways:
  - "One logical change per patch, each building and booting on its own so `git bisect` stays useful; no drive-by cleanups."
  - "Subject is `subsystem: summary`, imperative, about 70 characters; the body says the problem, then why, then your change."
  - "`Signed-off-by:` certifies the Developer Certificate of Origin, and `git commit -s` adds it."
  - "`Fixes:` with a 12-character hash and quoted subject names the bad commit; `Cc: stable@vger.kernel.org` asks for a backport."
  - "An AI assistant must never add `Signed-off-by:` or send the patch; the human signs off, is responsible and discloses it."
---

## One change, one patch

Read `Documentation/process/submitting-patches.rst` once, in full. Its core rules fit in a short list:

- **One logical change per patch.** A bug fix, a cleanup and a new feature are three patches. Each must build and boot on its own, so `git bisect` stays useful.
- **Don't mix in cleanups.** Whitespace changes in code you are not fixing hide the real change.
- **Make a series when it is big.** Patch 1 prepares, patch 2 uses it. Reviewers read small steps faster than one large diff.
- **Base it on the right tree.** The tree named in the `T:` lines of the `MAINTAINERS` entry, usually its `for-next` branch, not necessarily mainline.

## The commit message

The message is read for years, by people who don't know why you did it. It is as important as the code.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>  mm/slub: fix a leak  </code><small>subject</small></span>
    <span class="part part--2"><code>  why it is wrong, then how  </code><small>body</small></span>
    <span class="part part--3"><code>  Fixes: 54a4f0239f2e ("...")  </code><small>tags</small></span>
    <span class="part part--4"><code>  Signed-off-by: You  </code><small>DCO</small></span>
  </div>
  <figcaption>A commit message: subject, a blank line, a body that explains the problem, then tags, ending with your sign-off</figcaption>
</figure>

| Part | Rules |
|---|---|
| **Subject** | `subsystem: summary`, imperative ("fix", "add", not "fixed"), about 70-75 characters, no final period. The prefix is what other commits in that file use: check `git log --oneline -- <file>` |
| **Body** | wrapped at about 75 columns. First the problem and who it hurts (crash, slowdown, missing feature), then why the old code was wrong, then what you changed. Include the oops or the numbers for a performance claim |
| **Tags** | one per line at the end; see the table |
| **Sign-off** | `git commit -s` adds `Signed-off-by:` |

## The tags

| Tag | Meaning |
|---|---|
| `Signed-off-by:` | you certify the **Developer Certificate of Origin** (the text is in `submitting-patches.rst`): you wrote it or have the right to submit it under the file's license. Required on every patch. Everyone who handled the patch adds theirs |
| `Fixes: <sha12> ("subject")` | the commit that introduced the bug: at least the first 12 characters of the hash and its title in quotes. It tells stable maintainers where to backport |
| `Cc: stable@vger.kernel.org` | request a backport to stable kernels (rules in `Documentation/process/stable-kernel-rules.rst`) |
| `Reported-by:` | credit whoever found the bug, usually followed by `Closes:` with the report's URL |
| `Closes:` / `Link:` | `Closes:` marks the report your patch fully fixes; `Link:` points to the discussion or earlier version |
| `Suggested-by:` | someone proposed the idea |
| `Tested-by:` / `Reviewed-by:` / `Acked-by:` | added by others who ran it, read it, or approve it as stakeholders; don't add them yourself unless they said so in public |

> **Note:** `Reported-by:`, `Tested-by:` and the other tags from someone else need that person's permission, with two exceptions: it was given on the list, or `Reported-by:` credits a bug report they sent publicly.

Git can print a correct `Fixes:` line for you:

```
$ git log -1 --abbrev=12 --format='Fixes: %h ("%s")' <bad-commit>
```

## Make the files

`git format-patch` turns commits into email-ready files: `git format-patch -1` for one, `git format-patch -o out/ --cover-letter -3 origin/main..` for a series with `0000-cover-letter.patch`. The cover letter describes what the series does as a whole, what is tested and how; each patch's own message must still stand alone. Subjects get `[PATCH n/m]`, and later versions `[PATCH v2 n/m]`.

## AI coding assistants

The tree has two documents. `Documentation/process/coding-assistants.rst` says what an AI tool and its user must do:

| Rule in the document | In practice |
|---|---|
| follow the normal process | read `development-process.rst`, `coding-style.rst` and `submitting-patches.rst`; code must be GPL-2.0-only compatible and carry the right SPDX identifier |
| **AI agents must not add `Signed-off-by:`** | only a human can certify the DCO. The human reviews all generated code, adds their own sign-off and takes full responsibility |
| for bug-fixing, follow the listed steps | read the whole documentation; record the commit you worked on; try to build a reproducer and stop if the bug is not real; write a fix; build and verify it, with no new warnings and a clean `checkpatch.pl`; commit with a detailed message and a `Fixes:` tag, no sign-off; find maintainers with `get_maintainer.pl`; say what could not be done or tested; read `threat-model.rst` to decide whether it is a security bug |
| the assistant never sends anything | the human reviews the result and sends it, to the public list or, for vulnerabilities, as `security-bugs.rst` says |

`Documentation/process/generated-content.rst` adds the disclosure side: when a meaningful part of a patch came from a tool, say so in the changelog or cover letter, with the tool, the inputs or prompts, which parts it affected and how you tested. Maintainers may then treat it normally, review it harder, or reject it.

## Try it

In your clone from section 19 or your lab VM. See what real commit messages look like, then your own:

```
$ git log --oneline -3 --format='%h %s' -- mm/slub.c
3f2a91c4d7b0 mm/slub: avoid a NULL dereference in alloc_slab_obj_exts
8d014c6e22a1 slab: simplify the flow of kmem_cache_alloc_bulk()
51be7a00c3f9 mm/slub: fix an off-by-one in sheaf refill
$ git log --grep='Fixes:' -1 --format=%B | tail -4
Fixes: 0b7a1d4c8e63 ("mm/slub: add per-cpu sheaves")
Cc: stable@vger.kernel.org
Signed-off-by: A. Developer <dev@example.com>
```

(The hashes and subjects are made up to show the shape; yours will differ.) Turn the top commit into an email and look at its header:

```
$ git format-patch -1 --stdout | head -8
From 3f2a91c4d7b0e5a1... Mon Sep 17 00:00:00 2001
From: A. Developer <dev@example.com>
Date: Tue, 15 Dec 2026 10:12:03 +0100
Subject: [PATCH] mm/slub: avoid a NULL dereference in alloc_slab_obj_exts

...
```

> **Key idea:** one logical change per patch, a message that says why before how, a `Signed-off-by:` from a human who certifies the DCO, and `Fixes:` and `Cc: stable` on bug fixes. An AI assistant may help, but it never signs off, never sends, and its use is disclosed.

---
title: "Sending it"
order: 5
level: community
summary: "From a finished commit to mainline: checks, recipients, git send-email or b4, the v2/v3 review loop, the merge window, and what happens after applied."
topics: ["git send-email", "b4", "get_maintainer", "merge window"]
takeaways:
  - "Before sending, run `checkpatch.pl --strict`, build with `W=1`, boot it, and get recipients from `get_maintainer.pl`."
  - "Patches must be plain text inline, with no attachments, HTML or re-wrapped lines."
  - "`git send-email` sends files from `git format-patch`; `b4` tracks versions, the cover letter and collected tags for you."
  - "Answer every review comment, number resends `[PATCH v2]`, and put the changelog below the `---` line."
  - "Features must be in linux-next before the merge window opens; only fixes go in from `-rc2` to `-rc7`."
---

## Before you send

Run through this list on every patch. `Documentation/process/submit-checklist.rst` is the longer version.

| Check | Command |
|---|---|
| style | `./scripts/checkpatch.pl --strict 0001-*.patch`, or `-g HEAD` on a commit. Fix every `ERROR` and `WARNING`; explain any `CHECK` you keep |
| builds | build with the config that enables your code, with `W=1` for extra warnings, and again with it disabled if it has a Kconfig option |
| runs | boot it and exercise the change; say in the message what you ran |
| right people | `./scripts/get_maintainer.pl 0001-*.patch` prints maintainers, reviewers and lists to address |
| right tree | apply the patch on top of the maintainer's tree (the `T:` line) and check it still applies |

Put `To:` the maintainers and the list the script names. `Cc:` the reviewers it prints.

## Plain text only

Patches are replies-in-waiting: reviewers quote your code in their answers. So they must be **plain text**, inline in the body, with no attachments, no HTML, no re-wrapped lines and no tab-to-space conversion. Most mail clients damage patches; `Documentation/process/email-clients.rst` lists which can be set up safely. The safest way is not to use a client at all.

## Two ways to send

| | `git send-email` | `b4` |
|---|---|---|
| what it is | part of git, sends the files you made with `git format-patch` | a tool by the kernel.org developers, installed separately (docs at b4.docs.kernel.org) |
| flow | `git send-email --to=... --cc=... out/*.patch` | `b4 prep -n topic`, edit commits, `b4 prep --edit-cover`, `b4 send` |
| versions | you number them (`-v2`) and rewrite the changelog by hand | `b4 prep` tracks the version and builds the changelog and recipient list for you |
| after sending | you collect `Reviewed-by:` lines by hand | `b4 trailers -u` finds replies on lore and adds the tags to your commits |
| to test someone else's series | save the mails, `git am` | `b4 am <message-id>` fetches the series from lore |

Both send the same thing: one plain-text email per patch, threaded under the cover letter. `b4 send` can also deliver through a web endpoint for people whose mail server refuses `git send-email`. The email clients document tells you how to set up SMTP for `git send-email`.

A first send, with a trial run to yourself:

```
$ git send-email --dry-run --to=you@example.com out/*.patch
```

## The review cycle

Expect replies in days for active subsystems and weeks for quiet ones. After about a week of silence, a polite "ping" on the same thread is normal.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 240" role="img" aria-label="You commit and check the patch, then send it to the list. Reviewers answer. If they ask for changes you fix, bump the version to v2, v3 and send again. When it is accepted the maintainer applies it to the subsystem tree. It is merged into linux-next, then into mainline in the next merge window, and a fix tagged for stable is backported.">
    <defs><marker id="com-life-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M149 85H191" marker-end="url(#com-life-head)" />
    <path class="edge" d="M339 85H373" marker-end="url(#com-life-head)" />
    <path class="edge" d="M537 85H571" marker-end="url(#com-life-head)" />
    <path class="edge" d="M645 110V158" marker-end="url(#com-life-head)" />
    <path class="edge" d="M571 185H529" marker-end="url(#com-life-head)" />
    <path class="edge" d="M381 185H339" marker-end="url(#com-life-head)" />
    <path class="edge" d="M645 60V28H75V58" marker-end="url(#com-life-head)" />
    <text class="edge-label" x="360" y="20">changes requested: fix, then send v2, v3 ...</text>
    <text class="edge-label" x="635" y="138" style="text-anchor:end">accepted</text>
    <g class="node node--proc"><rect x="1" y="60" width="148" height="50" rx="8" /><text x="75" y="77">commit</text><text x="75" y="95">signed-off</text></g>
    <g class="node node--proc"><rect x="191" y="60" width="148" height="50" rx="8" /><text x="265" y="77">checkpatch</text><text x="265" y="95">build, test</text></g>
    <g class="node node--call"><rect x="373" y="60" width="164" height="50" rx="8" /><text x="455" y="77">send</text><text x="455" y="95">b4 or send-email</text></g>
    <g class="node node--call"><rect x="571" y="60" width="148" height="50" rx="8" /><text x="645" y="77">review</text><text x="645" y="95">on the list</text></g>
    <g class="node node--call"><rect x="571" y="160" width="148" height="50" rx="8" /><text x="645" y="177">applied</text><text x="645" y="195">subsystem tree</text></g>
    <g class="node node--muted"><rect x="381" y="160" width="148" height="50" rx="8" /><text x="455" y="177">linux-next</text><text x="455" y="195">daily merge</text></g>
    <g class="node node--ok"><rect x="191" y="160" width="148" height="50" rx="8" /><text x="265" y="177">mainline</text><text x="265" y="195">merge window</text></g>
  </svg>
  <figcaption>The patch life cycle: most of the time is spent in the review loop at the top</figcaption>
</figure>

Rules for the loop:

- **Answer every comment**, even with "done" or "no, because ...". Don't ignore one.
- **Version it.** `[PATCH v2]`, `[PATCH v3]` and so on. Below the `---` line, after the sign-off and before the diffstat, list what changed since the last version. That text is not part of the commit message.
- **Keep the tags you earned**, add the new ones, and drop a `Reviewed-by:` if you changed the patch a lot.
- **Don't send a new version in under a day** on a busy list; give others time to read.
- **Link the old version** in the cover letter of the new one, so reviewers can find the earlier discussion.

## After "applied"

The maintainer replies that it is applied, to which branch. It then goes to linux-next. If it is a fix, it may go into the current release; if it is a feature, it waits for the next merge window.

| When | What |
|---|---|
| any time | maintainers collect patches into their for-next branch; linux-next merges them daily |
| merge window | about two weeks after a release (`Documentation/process/2.Process.rst`), maintainers send pull requests; the window closes with `-rc1`. Features must be in linux-next **before** it opens |
| `-rc2` to `-rc7` | only fixes go in |
| release | about every nine or ten weeks |
| later | commits with `Cc: stable` are backported to stable trees |

Missing the window just means waiting about two months. Don't rush a feature in at `-rc1`.

## Try it

In your clone from section 19 or your lab VM. Find who your patch goes to:

```
$ ./scripts/get_maintainer.pl --nogit --nom --nor -f kernel/sched/core.c
linux-kernel@vger.kernel.org (open list:SCHEDULER)
```

Check that you have the modern tool, and see what a prepared series looks like in b4:

```
$ b4 --version
0.14.2
$ b4 prep -n sched-typo
Created new branch b4/sched-typo
Created the default cover letter, you can edit with --edit-cover.
```

If `b4` is not installed, `pip install --user b4` or your package manager has it. Run `b4 prep` in a throwaway branch of your clone, not in a branch you care about.

> **Key idea:** check with `checkpatch.pl`, build and test, find recipients with `get_maintainer.pl`, and send plain text with `git send-email` or `b4`. Then answer reviews with versioned resends (v2, v3) until a maintainer applies it; it reaches mainline in the next merge window.

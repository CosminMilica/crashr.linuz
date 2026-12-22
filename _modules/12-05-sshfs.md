---
title: "SSHFS"
order: 5
level: file-sharing
summary: "Mount a directory from any machine you can SSH into, as a regular user, with no server setup."
topics: ["sshfs", "fusermount", "FUSE", "SFTP"]
takeaways:
  - "`sshfs user@host:dir ~/remote` mounts anything you can reach by SSH, with no server setup."
  - "Mount as a regular user so the files carry your ownership, and unmount with `fusermount -u`."
  - "It is a FUSE filesystem: each file operation becomes an SFTP request, which makes it slower than other options."
  - "Try it first, and move to NFS or Samba only if it is too slow or many users need the tree."
---

## A filesystem over SSH

**SSHFS** mounts a remote directory over an ordinary SSH connection. If you can `ssh` to a machine, you can mount its files. It is the simplest way to share files between Linux machines when the setup isn't complicated.

It is a [FUSE]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}) filesystem: the kernel passes each file operation to the `sshfs` process in user space, which turns it into SFTP requests to the remote host.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="On your machine, ls ~/remote goes to the kernel's FUSE layer, which hands it to the sshfs process. sshfs talks SSH to sshd on the remote host, which starts sftp-server, which reads the remote files.">
    <defs><marker id="sshfs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="740" height="70" rx="10" />
    <rect class="band" x="0" y="124" width="740" height="70" rx="10" />
    <text class="band-label" x="16" y="41">Your machine</text>
    <text class="band-label" x="16" y="159">Remote host</text>
    <path class="edge" d="M292 41H328" marker-end="url(#sshfs-head)" />
    <path class="edge" d="M482 41H518" marker-end="url(#sshfs-head)" />
    <path class="edge" d="M580 63V137" marker-end="url(#sshfs-head)" />
    <path class="edge" d="M518 159H482" marker-end="url(#sshfs-head)" />
    <path class="edge" d="M328 159H292" marker-end="url(#sshfs-head)" />
    <text class="edge-label" x="620" y="104">SSH</text>
    <g class="node node--proc"><rect x="150" y="21" width="140" height="40" rx="8" /><text x="220" y="41">ls ~/remote</text></g>
    <g class="node node--call"><rect x="330" y="21" width="150" height="40" rx="8" /><text x="405" y="41">kernel: FUSE</text></g>
    <g class="node node--proc"><rect x="520" y="21" width="120" height="40" rx="8" /><text x="580" y="41">sshfs</text></g>
    <g class="node node--proc"><rect x="520" y="139" width="120" height="40" rx="8" /><text x="580" y="159">sshd</text></g>
    <g class="node node--proc"><rect x="330" y="139" width="150" height="40" rx="8" /><text x="405" y="159">sftp-server</text></g>
    <g class="node node--ok"><rect x="150" y="139" width="140" height="40" rx="8" /><text x="220" y="159">files</text></g>
  </svg>
  <figcaption>The remote side only needs a normal SSH server with SFTP enabled</figcaption>
</figure>

## Mounting and unmounting

Install your distribution's `sshfs` package, create an empty directory you own, and mount:

```
$ mkdir ~/remote
$ sshfs alice@host:projects ~/remote
$ ls ~/remote
notes.txt  site/
```

The form is `user@host:dir`, as with `scp`. Leave out `user@` if your username is the same on both sides, and leave out `dir` (keep the colon) to mount your remote home directory. You are asked for a password unless you use SSH keys.

Mount as a regular user, not as root: the files then show up with your ownership and your permissions. To unmount:

```
$ fusermount -u ~/remote
```

Some systems name it `fusermount3`. Root can also use `umount`.

| Option | Effect |
|---|---|
| `-p 2222` | connect to another SSH port |
| `-o reconnect` | reconnect by itself after a network drop |
| `-o idmap=user` | show files owned by the remote user as yours, when your user IDs differ |

## Strengths and limits

| Good | Not so good |
|---|---|
| almost no setup: any SSH server with SFTP (the default) will do | slower than other options: encryption, translation and transport all cost time |
| works on any network you can SSH across, trusted or not | made for one user at a time, not for many users sharing a tree |
| encrypted and authenticated, like SSH itself | a dropped connection leaves the mount stuck until it reconnects or you unmount |

It is so quick to set up that it's worth trying first. Move to NFS or Samba only if it turns out too slow or you need many users.

> **Key idea:** `sshfs user@host:dir mountpoint` mounts anything you can reach with SSH, encrypted and without server setup. Unmount it with `fusermount -u`.

---
title: "Cloud storage"
order: 7
level: file-sharing
summary: "Mount cloud buckets with FUSE, and see why Linux still has no single standard way to share files."
topics: ["FUSE", "rclone", "S3", "AFS"]
takeaways:
  - "A FUSE client such as `rclone mount mys3:my-bucket ~/bucket` makes a cloud bucket look like a directory."
  - "A bucket is not a real filesystem: renaming copies, changing one byte rewrites the file, and every operation is an HTTPS request."
  - "Durable storage is not a backup; deleted files are gone unless versioning is on, and `rclone sync` is a simple backup tool."
  - "No sharing system is fast, secure and easy at once; NFS trusts its clients, while AFS needs Kerberos."
  - "Cloud storage uses TLS and user-space FUSE clients, avoiding both a Kerberos server and kernel code."
---

## Cloud storage on Linux

Object storage services such as Amazon S3 or Google Cloud Storage are another place to keep files. They are slower than storage on your own network, but you never maintain the hardware, and the provider keeps your data on several disks for you.

Every provider has a web page and an API. To use a bucket like a directory, you mount it with a **FUSE** client: a user-space program between the kernel and the provider. Popular ones are `rclone mount` (works with dozens of providers), `s3fs`, `gcsfuse` and `mount-s3`. Each is set up differently; with `rclone` it looks like this:

```
$ rclone config                          # once: add a remote called "mys3"
$ rclone mount mys3:my-bucket ~/bucket   # stays in the foreground
$ fusermount -u ~/bucket                 # unmount from another terminal
```

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="Two ways a client reaches its files. With NFS, an application calls the NFS client inside the kernel, which talks the NFS protocol to the server. With cloud storage, an application calls the kernel's FUSE layer, which hands the request to rclone in user space, which talks HTTPS to the bucket.">
    <defs><marker id="cloud-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="740" height="70" rx="10" />
    <rect class="band" x="0" y="94" width="740" height="70" rx="10" />
    <text class="band-label" x="16" y="41">NFS</text>
    <text class="band-label" x="16" y="129">Cloud</text>
    <path class="edge" d="M182 41H228" marker-end="url(#cloud-head)" />
    <path class="edge" d="M382 41H598" marker-end="url(#cloud-head)" />
    <path class="edge" d="M182 129H228" marker-end="url(#cloud-head)" />
    <path class="edge" d="M382 129H428" marker-end="url(#cloud-head)" />
    <path class="edge" d="M532 129H598" marker-end="url(#cloud-head)" />
    <text class="edge-label" x="490" y="31">NFS protocol</text>
    <text class="edge-label" x="565" y="119">HTTPS</text>
    <g class="node node--proc"><rect x="90" y="21" width="90" height="40" rx="8" /><text x="135" y="41">app</text></g>
    <g class="node node--call"><rect x="230" y="21" width="150" height="40" rx="8" /><text x="305" y="41">kernel: NFS</text></g>
    <g class="node node--muted"><rect x="600" y="21" width="130" height="40" rx="8" /><text x="665" y="41">server</text></g>
    <g class="node node--proc"><rect x="90" y="109" width="90" height="40" rx="8" /><text x="135" y="129">app</text></g>
    <g class="node node--call"><rect x="230" y="109" width="150" height="40" rx="8" /><text x="305" y="129">kernel: FUSE</text></g>
    <g class="node node--proc"><rect x="430" y="109" width="100" height="40" rx="8" /><text x="480" y="129">rclone</text></g>
    <g class="node node--ok"><rect x="600" y="109" width="130" height="40" rx="8" /><text x="665" y="129">bucket</text></g>
  </svg>
  <figcaption>NFS needs a client inside the kernel; a FUSE client is an ordinary program</figcaption>
</figure>

| Watch out for | Why |
|---|---|
| it isn't a real filesystem | a bucket stores whole objects: renaming means copying, and changing one byte rewrites the file |
| speed | every operation is an HTTPS request over the internet |
| backups | durable storage is not a backup: delete a file and it is gone, unless you turn on versioning |

Often you don't need a mount at all. `rclone sync ~/docs mys3:backup/docs` works like [rsync]({{ site.baseurl }}{% link _modules/12-02-rsync.md %}) with `--delete`, and is a simple way to back up a directory.

## The state of network file sharing

After all these tools, network file sharing on Linux may feel unfinished. It is. Here is how the options compare:

| Tool | Setup | Security out of the box | Client runs in |
|---|---|---|---|
| `http.server` | none | none | a browser |
| SSHFS | none, just SSH | SSH login and encryption | user space (FUSE) |
| Samba / SMB | moderate | passwords; SMB 3 can encrypt | the kernel |
| NFS | moderate | trusts client hosts and user IDs | the kernel |
| cloud via FUSE | an account | provider login over TLS | user space (FUSE) |

Two problems have never been fully solved:

- **Performance**: network latency (see [Sharing basics]({{ site.baseurl }}{% link _modules/12-03-sharing-basics.md %})), and programs that freeze when their storage is unreachable.
- **Security**: NFS trusts its clients unless you add Kerberos. SMB is better, with encryption built into current versions.

Systems that solve both exist. The best known is **AFS** (Andrew File System), designed in the 1980s and still used by universities and banks. But it requires **Kerberos**, which means running and maintaining an authentication server. Big institutions do that anyway; a home or small office won't, and picks NFS or SMB instead. Windows is similar: Kerberos arrived with Active Directory domains, which small networks rarely have.

The other problem is where the client lives. Traditional clients, NFS above all, run in the kernel. Network file sharing is complex, authentication doesn't belong in the kernel, and few developers can work on kernel code, so these systems evolve slowly.

Cloud storage changed the picture. Its access is built on **TLS**, so there is no Kerberos server to run, and its clients are FUSE programs, so authentication, encryption and everything else happen in user space. Future sharing systems may well follow that path.

> **Key idea:** cloud storage is mounted with FUSE programs such as `rclone`, using TLS instead of Kerberos. No single sharing system is fast, secure and easy at once, so you pick the tool that fits the job.

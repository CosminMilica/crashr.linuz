---
title: "Remote access"
order: 4
level: actions
summary: "The file and remote-exec provisioners, the connection block, bastion hosts and proxies, and why reaching into a server from Terraform is fragile."
topics: ["remote-exec", "file", "connection", "bastion"]
takeaways:
  - "`file` uploads and `remote-exec` runs commands on the new server, both through a shared `connection` block."
  - "SSH host keys are not verified by default; set `host_key` if a fake target matters."
  - "Remote provisioners need a network path, a credential and a finished server at apply time, so autoscaled servers are out."
  - "Prefer boot data or a baked image so Terraform never has to log in; feed keys from ephemeral values if you must."
---

## Reaching into a server

`file` and `remote-exec` work on the new resource itself. Terraform opens an SSH connection (or WinRM for Windows), uploads or runs something, and closes it.

| Provisioner | Key arguments | Notes |
|---|---|---|
| `file` | `source` or `content`, `destination` | copies a file or directory; `content` writes a string instead of a file |
| `remote-exec` | `inline`, `script` or `scripts` | `inline` is a list of command strings, `script` and `scripts` upload local scripts and run them |

Every remote provisioner needs a `connection` block. Put it on the resource to share it between provisioners, or inside one provisioner to override it.

```hcl
resource "aws_instance" "web" {
  ami           = "ami-0abcdef1234567890"
  instance_type = "t3.micro"

  connection {
    type        = "ssh"
    user        = "ubuntu"
    host        = self.public_ip
    private_key = file("~/.ssh/deploy_key")
    host_key    = var.host_key
  }

  provisioner "file" {
    source      = "conf/app.conf"
    destination = "/tmp/app.conf"
  }

  provisioner "remote-exec" {
    inline = [
      "sudo mv /tmp/app.conf /etc/app.conf",
      "sudo systemctl restart app",
    ]
  }
}
```

Both provisioners use the shared connection and run in order: upload first, then restart. Uploads over SSH need the `scp` program on the target. By default the file lands relative to the login user's home directory, and with that user's permissions, which is why the example uploads to `/tmp` and moves the file with `sudo`.

## The connection block

<figure class="flow" style="--w: 750px">
  <svg viewBox="0 0 750 150" role="img" aria-label="Terraform on your machine connects over SSH to a target server. In the direct case the arrow goes straight to the target. With a bastion_host set, the arrow goes first to the bastion host and from there to the target. With proxy_host set, Terraform first connects to the proxy.">
    <defs><marker id="rp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="53" width="100" height="44" rx="8" /><text x="60" y="75">terraform</text></g>
    <g class="node node--muted"><rect x="222" y="53" width="90" height="44" rx="8" /><text x="267" y="75">proxy</text></g>
    <g class="node node--call"><rect x="424" y="53" width="100" height="44" rx="8" /><text x="474" y="75">bastion</text></g>
    <g class="node node--ok"><rect x="636" y="53" width="100" height="44" rx="8" /><text x="686" y="75">target</text></g>
    <path class="edge" d="M110 75H222" marker-end="url(#rp-head)" />
    <path class="edge" d="M312 75H424" marker-end="url(#rp-head)" />
    <path class="edge" d="M524 75H636" marker-end="url(#rp-head)" />
    <text class="edge-label" x="166" y="63">proxy_host</text>
    <text class="edge-label" x="368" y="63">bastion_host</text>
    <text class="edge-label" x="580" y="63">host</text>
    <path class="edge" d="M60 97V128H686V97" marker-end="url(#rp-head)" />
    <text class="edge-label" x="373" y="120">direct: host only</text>
  </svg>
  <figcaption>Terraform connects to the proxy first (if set), then the bastion (if set), then the target</figcaption>
</figure>

| Argument | Meaning | Default |
|---|---|---|
| `type` | `ssh` or `winrm` | `ssh` |
| `host` | address to connect to (use `self.public_ip` or `self.private_ip`) | none |
| `user`, `password`, `private_key` | credentials | `root` for ssh |
| `host_key` | the server's public key or signing CA, to verify the connection | none: not verified |
| `timeout` | how long to wait for the connection | 5 minutes |
| `script_path` | where scripts are uploaded on the target | `/tmp/terraform_%RAND%.sh` on Unix |
| `bastion_host`, `bastion_user`, `bastion_private_key`, `bastion_host_key` | an intermediate SSH server to jump through | none |
| `proxy_scheme`, `proxy_host`, `proxy_port` | an HTTP, HTTPS or SOCKS5 proxy to reach the bastion or target | none |

The `%RAND%` in `script_path` is replaced with random digits so that parallel provisioners do not overwrite each other. Set `script_path` when the target has no writable `/tmp`; a relative path puts the script in the login user's home directory.

A bastion setup looks like this:

```hcl
connection {
  type                = "ssh"
  user                = "ubuntu"
  host                = self.private_ip
  private_key         = file("~/.ssh/deploy_key")
  bastion_host        = "bastion.example.com"
  bastion_user        = "ubuntu"
  bastion_private_key = file("~/.ssh/deploy_key")
  script_path         = "/home/ubuntu/tf_%RAND%.sh"
}
```

> **Note:** SSH host keys are **not checked by default**, because the usual target is a server that was created a minute ago and has no known key yet. That makes the connection open to a machine posing as the target. If that matters, distribute the key through another channel (for example read it from the console output or a secrets store) and set `host_key`. On Windows targets prefer a modern OpenSSH server over WinRM, and write paths with forward slashes, since the backslash is the escape character in a Terraform string.

## Why this is the weakest option

Remote provisioners ask a lot of the environment:

| Requirement | Consequence |
|---|---|
| a network path from where Terraform runs to the target | VPN, bastion or public SSH, and a CI runner that can use it |
| a credential for the target in Terraform's hands | a private key or password on the runner, and in state if it comes from a resource |
| a finished, reachable server at creation time | autoscaled servers that Terraform never sees cannot be provisioned |
| a command that works on the first try | otherwise the whole server is tainted and rebuilt (module 15-03) |

The alternatives from module 15-01 avoid all four: boot data runs inside the server, a baked image already holds the software, and a configuration management tool connects with its own agent and credentials. If you do keep a provisioner, treat the key like any other secret and see how pipelines handle it in [secrets in CI]({{ site.baseurl }}{% link _cicd/10-05-sast-and-secrets.md %}).

## Sensitive and ephemeral values

Provisioner and connection blocks accept sensitive values, and Terraform hides them in logs. Since Terraform 1.10 they also accept **ephemeral** values, which are not stored in the plan or state at all. A private key or password read from an ephemeral source is therefore the safest way to feed a `connection` block. The Secrets & sensitive data section covers ephemeral values.

Provisioners are normally built in, and the docs advise against third-party ones. They are loaded as plugins from a `terraform.d/plugins` directory, in your home directory or next to the Terraform binary.

> **Key idea:** `file` and `remote-exec` push changes into a server over SSH or WinRM and need a network path and a credential at apply time. Verify the host key where you can, and prefer boot data or an image so Terraform never needs to log in.

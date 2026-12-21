---
title: "Cheat sheet"
order: 10
level: network-services
summary: "Section 10 on one page: clients and servers, SSH, diagnostic tools, RPC, security and sockets."
topics: ["cheat sheet"]
---

## Network services on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-01-clients-and-servers.md %}">Clients and servers</a></h3>
    <dl>
      <dt>server</dt><dd>process listening on a port</dd>
      <dt>client</dt><dd>process that connects to it</dd>
      <dt><code>telnet host 80</code></dt><dd>talk to a TCP service by hand</dd>
      <dt><code>nc -C host 80</code></dt><dd>the same with netcat</dd>
      <dt><code>openssl s_client</code></dt><dd>the same over TLS (port 443)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-02-inside-a-request.md %}">Inside a request</a></h3>
    <dl>
      <dt><code>curl -v URL</code></dt><dd>show request and reply headers</dd>
      <dt><code>--trace-ascii f</code></dt><dd>log every byte sent and received</dd>
      <dt><code>=&gt;</code> / <code>&lt;=</code></dt><dd>sent / received in the trace</dd>
      <dt>blank line</dt><dd>ends the HTTP header</dd>
      <dt>kernel</dt><dd>sees only a byte stream</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-03-ssh.md %}">SSH</a></h3>
    <dl>
      <dt><code>ssh user@host</code></dt><dd>log in; add a command to run it</dd>
      <dt><code>ssh-keygen -t ed25519</code></dt><dd>make your key pair</dd>
      <dt><code>ssh-copy-id host</code></dt><dd>install your key on a server</dd>
      <dt><code>ssh-keygen -R host</code></dt><dd>forget a changed host key</dd>
      <dt><code>scp</code> / <code>sftp</code></dt><dd>copy files over SSH</dd>
      <dt><code>sshd -t</code></dt><dd>check the server config</dd>
      <dt><code>fail2ban-client status sshd</code></dt><dd>who is banned</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-03-ssh.md %}">SSH files</a></h3>
    <dl>
      <dt><code>sshd_config</code></dt><dd>server config in <code>/etc/ssh</code>, plus <code>sshd_config.d/</code></dd>
      <dt><code>ssh_config</code></dt><dd>client defaults in <code>/etc/ssh</code></dd>
      <dt><code>ssh_host_*_key</code></dt><dd>server's host keys in <code>/etc/ssh</code></dd>
      <dt><code>known_hosts</code></dt><dd>servers you trust, in <code>~/.ssh</code></dd>
      <dt><code>authorized_keys</code></dt><dd>keys allowed to log in as you</dd>
      <dt><code>~/.ssh/config</code></dt><dd>per-host shortcuts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-04-superservers.md %}">Superservers</a></h3>
    <dl>
      <dt><code>inetd</code>, <code>xinetd</code></dt><dd>old: listen and start a program per connection</dd>
      <dt><code>.socket</code> unit</dt><dd>systemd's replacement</dd>
      <dt><code>Accept=yes</code></dt><dd>one service instance per connection</dd>
      <dt><code>StandardInput=socket</code></dt><dd>the connection becomes stdin/stdout</dd>
      <dt><code>hosts.allow</code></dt><dd>TCP wrappers, obsolete</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-05-probing.md %}">Probing the network</a></h3>
    <dl>
      <dt><code>ss -tlnp</code></dt><dd>TCP servers and their processes</dd>
      <dt><code>lsof -i:22</code></dt><dd>who uses port 22</dd>
      <dt><code>lsof -iTCP -sTCP:LISTEN</code></dt><dd>every TCP server</dd>
      <dt><code>tcpdump -n port 80</code></dt><dd>watch packets; <code>-w</code> save, <code>-r</code> read</dd>
      <dt><code>nc -l 1234</code></dt><dd>listen; <code>nc host 1234</code> connects</dd>
      <dt><code>nmap host</code></dt><dd>scan ports, only your own hosts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-06-rpc.md %}">RPC</a></h3>
    <dl>
      <dt>RPC</dt><dd>call a function on another host</dd>
      <dt>program number</dt><dd>how RPC services are named</dd>
      <dt><code>rpcbind</code></dt><dd>maps program numbers to ports</dd>
      <dt>port 111</dt><dd>rpcbind; never expose it</dd>
      <dt><code>rpcinfo -p host</code></dt><dd>list registered services</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-07-staying-safe.md %}">Staying safe</a></h3>
    <dl>
      <dt>fewer services</dt><dd>nothing to attack</dd>
      <dt>firewall</dt><dd>hide what must stay internal</dd>
      <dt>updates</dt><dd>for everything the internet reaches</dd>
      <dt>no cleartext</dt><dd>no <code>telnetd</code>, <code>ftpd</code>, <code>rlogind</code></dd>
      <dt>advisories</dt><dd>your distribution's, plus CVE records</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-08-sockets.md %}">Sockets</a></h3>
    <dl>
      <dt><code>SOCK_STREAM</code></dt><dd>TCP stream socket</dd>
      <dt><code>SOCK_DGRAM</code></dt><dd>UDP datagram socket</dd>
      <dt><code>bind()</code>, <code>listen()</code></dt><dd>set up a server socket</dd>
      <dt><code>accept()</code></dt><dd>new socket per connection</dd>
      <dt><code>connect()</code></dt><dd>client side</dd>
      <dt><code>socket:[N]</code></dt><dd>a socket in <code>/proc/PID/fd</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/10-09-unix-sockets.md %}">Unix sockets</a></h3>
    <dl>
      <dt>Unix socket</dt><dd>local IPC, no network behind it</dd>
      <dt><code>s</code> in <code>ls -l</code></dt><dd>a socket file</dd>
      <dt><code>/run/...sock</code></dt><dd>where they usually live</dd>
      <dt><code>ss -xlp</code></dt><dd>listening Unix sockets</dd>
      <dt><code>lsof -U</code></dt><dd>all of them, per process</dd>
      <dt><code>nc -U path</code></dt><dd>connect to one</dd>
    </dl>
  </section>
</div>

---
title: "Probing the network"
order: 5
level: network-services
summary: "Find who listens where with ss and lsof, watch packets with tcpdump, connect with netcat, scan with nmap."
topics: ["ss", "lsof -i", "tcpdump", "nmap"]
takeaways:
  - "`ss -tlnp` lists listening sockets with processes; `0.0.0.0` and `[::]` are reachable from the network, `127.0.0.1` only locally."
  - "`lsof -n -P -i` shows which process owns each connection, and `lsof -iTCP -sTCP:LISTEN` is a quick server inventory."
  - "`tcpdump -n -i eth0 port 80` prints packets; `-w file.pcap` saves them for Wireshark, and quote filters with `!` or parentheses."
  - "`nc -zv host 22` tests a port without sending data, and `nc -l 1234` listens for one connection."
  - "`nmap host` scans the 1000 most common TCP ports; scan from inside and outside to see what the firewall blocks."
---

## Pick the tool by question

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="Three questions and their tools. Which process uses a port: lsof -i and ss -p. Which ports are open: ss, nc and nmap. What is on the wire: tcpdump.">
    <rect class="band" x="0" y="6" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="76" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="146" width="760" height="62" rx="10" />
    <text class="band-label" x="16" y="37">Which process?</text>
    <text class="band-label" x="16" y="107">Which ports?</text>
    <text class="band-label" x="16" y="177">What's on the wire?</text>
    <g class="node node--proc"><rect x="220" y="17" width="160" height="40" rx="8" /><text x="300" y="37">lsof -i</text></g>
    <g class="node node--proc"><rect x="396" y="17" width="160" height="40" rx="8" /><text x="476" y="37">ss -p</text></g>
    <g class="node node--ok"><rect x="220" y="87" width="160" height="40" rx="8" /><text x="300" y="107">ss -tuln</text></g>
    <g class="node node--ok"><rect x="396" y="87" width="160" height="40" rx="8" /><text x="476" y="107">nc</text></g>
    <g class="node node--ok"><rect x="572" y="87" width="160" height="40" rx="8" /><text x="652" y="107">nmap</text></g>
    <g class="node node--call"><rect x="220" y="157" width="160" height="40" rx="8" /><text x="300" y="177">tcpdump</text></g>
  </svg>
  <figcaption>Application-layer problems often end up as a port or packet question</figcaption>
</figure>

## ss: sockets at a glance

`ss` lists the system's sockets. It replaces the older `netstat` (from the `net-tools` package, missing on many new systems) and takes almost the same options:

| Option | Shows |
|---|---|
| `-t` / `-u` | TCP / UDP sockets |
| `-l` | only listening sockets |
| `-a` | all sockets, listening and connected |
| `-n` | numbers, no name lookups (faster, works when DNS is broken) |
| `-p` | the process behind each socket (root sees all) |
| `-4` / `-6` | IPv4 / IPv6 only |

```
$ sudo ss -tlnp
State  Recv-Q Send-Q Local Address:Port  Peer Address:Port Process
LISTEN 0      128          0.0.0.0:22         0.0.0.0:*     users:(("sshd",pid=812,fd=3))
LISTEN 0      4096       127.0.0.1:631        0.0.0.0:*     users:(("cupsd",pid=640,fd=7))
LISTEN 0      128             [::]:22            [::]:*     users:(("sshd",pid=812,fd=4))
```

`0.0.0.0` and `[::]` mean "every address": reachable from the network. `127.0.0.1` means this machine only.

## lsof -i

`lsof` lists open files, and network connections count. `-n` skips host name lookups, `-P` port name lookups:

```
$ sudo lsof -n -P -i
COMMAND   PID  USER  FD  TYPE DEVICE SIZE/OFF NODE NAME
sshd      812  root  3u  IPv4  21304      0t0  TCP *:22 (LISTEN)
cupsd     640  root  7u  IPv4  19022      0t0  TCP 127.0.0.1:631 (LISTEN)
avahi-dae 598 avahi 12u  IPv4  18810      0t0  UDP *:5353
ssh      4410 juser  3u  IPv4  80213      0t0  TCP 192.168.1.20:51522->192.0.2.15:22 (ESTABLISHED)
firefox  3120 juser 88u  IPv4  77412      0t0  TCP 192.168.1.20:40118->203.0.113.30:443 (ESTABLISHED)
```

The first three are servers, the last two are clients. As a regular user you only see your own processes. Narrow it down with `-i[4|6][protocol][@host][:port]`:

| Command | Shows |
|---|---|
| `lsof -i:22` | anything using port 22 |
| `lsof -iTCP:443` | TCP port 443 only |
| `lsof -i6TCP:443` | the same, IPv6 only |
| `lsof -iTCP:ssh` | service names from `/etc/services` work too |
| `lsof -iTCP -sTCP:LISTEN` | every TCP server: a quick inventory |
| `lsof -iUDP` | UDP sockets; they don't "listen", so clients show up too |

## tcpdump

Normally a network card ignores traffic that isn't addressed to it. `tcpdump` switches it to **promiscuous mode** and prints every packet it sees:

```
$ sudo tcpdump -n -i eth0 port 80
listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes
10:14:02.118230 IP 192.168.1.20.48455 > 203.0.113.10.80: Flags [S], seq 3200063165, win 64240, length 0
10:14:02.131874 IP 203.0.113.10.80 > 192.168.1.20.48455: Flags [S.], seq 3494716463, ack 3200063166, win 65160, length 0
10:14:02.131950 IP 192.168.1.20.48455 > 203.0.113.10.80: Flags [.], ack 1, win 502, length 0
10:14:02.132210 IP 192.168.1.20.48455 > 203.0.113.10.80: Flags [P.], seq 1:75, ack 1, win 502, length 74: HTTP: GET / HTTP/1.1
```

That is a TCP handshake (`S`, `S.`, `.`) followed by an HTTP request. `ip link` shows your interface names; `-i any` listens on all of them.

A filter is made of **primitives** joined by **operators** (`and`, `or`, `not` or `!`, and parentheses):

| Primitive | Matches |
|---|---|
| `tcp`, `udp` | TCP or UDP packets |
| `ip`, `ip6` | IPv4 or IPv6 packets |
| `port 443` | TCP or UDP packets to or from port 443 |
| `host 192.0.2.15` | packets to or from that host |
| `net 192.168.1.0/24` | packets to or from that network |

```
$ sudo tcpdump -n udp or port 80 or port 443
$ sudo tcpdump -n 'host 192.0.2.15 and not port 22'
$ sudo tcpdump -n -w capture.pcap port 53      # save to a file
$ tcpdump -n -r capture.pcap                   # read it back
```

Quote filters that contain `!` or parentheses so the shell leaves them alone. The full syntax is in `man pcap-filter`. For long sessions, the graphical **Wireshark** opens the same `.pcap` files.

> **Note:** `tcpdump` can show whole packet contents, and not all traffic is encrypted. Only capture on networks you own or have permission to watch.

## netcat

`nc` (netcat) is a raw network pipe: what you type goes out, what arrives is printed.

| Command | What it does |
|---|---|
| `nc host port` | connect to a TCP port |
| `nc -l 1234` | listen on port 1234 and wait for one connection |
| `nc -u host port` | use UDP |
| `nc -v host port` | say what happened (it is silent otherwise, but sets the exit code) |
| `nc -zv host 22` | only test whether the port accepts connections, send nothing |
| `nc -4` / `nc -6` | force IPv4 / IPv6 |

Try it with two terminals: run `nc -l 1234` in one and `nc localhost 1234` in the other, then type in either. `Ctrl-C` ends it. netcat stays connected until the other side hangs up, even after its own input ends, so a pipeline into `nc` may not return your prompt.

> **Note:** there are several netcats. Debian and Ubuntu install the OpenBSD one, Fedora and RHEL ship Nmap's `ncat` as `nc`. The basics above work in both, but check `man nc` for the rest. The old "traditional" netcat needs `nc -l -p 1234` to listen.

## nmap

**nmap** scans a host or a whole network for open ports:

```
$ nmap 192.168.1.30
Starting Nmap 7.94 ( https://nmap.org ) at 2026-12-21 10:20 EET
Nmap scan report for 192.168.1.30
Host is up (0.00031s latency).
Not shown: 997 closed tcp ports (conn-refused)
PORT    STATE SERVICE
22/tcp  open  ssh
80/tcp  open  http
111/tcp open  rpcbind
Nmap done: 1 IP address (1 host up) scanned in 0.09 seconds
```

| Command | Scans |
|---|---|
| `nmap host` | the 1000 most common TCP ports |
| `nmap -p- host` | all 65535 TCP ports |
| `sudo nmap -sU host` | UDP ports (slow) |
| `nmap -6 host` | over IPv6: shows services that ignore IPv6, or that you forgot to firewall there |
| `nmap 192.168.1.0/24` | every host on a network |

Scan your machine from itself **and** from another host, ideally one outside your network. The difference is what your firewall blocks.

> **Note:** only scan machines and networks you own or have written permission to scan. Admins watch for port scans, and scanning other people's systems can get you blocked or into legal trouble.

> **Key idea:** `ss -tlnp` and `lsof -i` tell you which process owns which port, `nc` and `nmap` test ports from the outside, and `tcpdump` shows the packets themselves.

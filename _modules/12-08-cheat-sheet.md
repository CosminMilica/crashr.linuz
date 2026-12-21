---
title: "Cheat sheet"
order: 8
level: file-sharing
summary: "Section 12 on one page: copying, syncing and sharing files, grouped by tool."
topics: ["cheat sheet"]
---

## File sharing on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/12-01-quick-copy.md %}">Quick copy</a></h3>
    <dl>
      <dt><code>python3 -m http.server</code></dt><dd>serve this directory on port 8000, trusted networks only</dd>
      <dt><code>--bind addr</code></dt><dd>listen on one address only; <code>--directory d</code> serves another one</dd>
      <dt><code>scp f host:dir</code></dt><dd>copy over SSH; <code>-r</code> for directories</dd>
      <dt><code>scp host:f .</code></dt><dd>copy from the remote side</dd>
      <dt><code>sftp host</code></dt><dd>interactive <code>get</code> / <code>put</code> over SSH</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/12-02-rsync.md %}">rsync</a></h3>
    <dl>
      <dt><code>rsync -a dir host:d</code></dt><dd>creates <code>d/dir</code></dd>
      <dt><code>rsync -a dir/ host:d</code></dt><dd>copies the contents into <code>d</code></dd>
      <dt><code>-nv</code></dt><dd>dry run, list everything; use it first</dd>
      <dt><code>--delete</code></dt><dd>remove destination files not in the source</dd>
      <dt><code>--exclude=.git</code></dt><dd>skip a name anywhere; <code>/</code> anchors to the transfer top</dd>
      <dt><code>-c</code> / <code>-u</code> / <code>-b</code></dt><dd>compare checksums / keep newer / back up old</dd>
      <dt><code>--bwlimit=1000</code></dt><dd>cap at about 1 MB/s; <code>-z</code> compresses</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/12-03-sharing-basics.md %}">Sharing basics</a></h3>
    <dl>
      <dt>copy</dt><dd>each machine has its own file</dd>
      <dt>share</dt><dd>one file on a server, mounted by clients</dd>
      <dt>latency</dt><dd>the wait per file; many small files are slow</dd>
      <dt>sequential</dt><dd>big files read in order work well</dd>
      <dt>3 questions</dt><dd>authentication, authorization, encryption</dd>
      <dt>VPN, <code>stunnel</code></dt><dd>protect a protocol that can't protect itself</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/12-04-samba.md %}">Samba server</a></h3>
    <dl>
      <dt><code>smb.conf</code></dt><dd>in <code>/etc/samba</code>: <code>[global]</code>, then one section per share</dd>
      <dt><code>testparm</code></dt><dd>check the file after every edit</dd>
      <dt><code>smbpasswd -a u</code></dt><dd>add a Samba password for Linux user <code>u</code></dd>
      <dt><code>pdbedit -L</code></dt><dd>list Samba users</dd>
      <dt><code>smbd</code> / <code>nmbd</code></dt><dd>file server / NetBIOS names (<code>smb</code> / <code>nmb</code> on Fedora)</dd>
      <dt><code>[homes]</code>, <code>[printers]</code></dt><dd>special shares for home directories and CUPS printers</dd>
      <dt><code>/var/log/samba</code></dt><dd><code>log.smbd</code>, <code>log.nmbd</code>, one per client</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/12-04-samba.md %}">Samba client</a></h3>
    <dl>
      <dt><code>smbclient -L //srv</code></dt><dd>list shares; <code>-U user</code> if your name differs</dd>
      <dt><code>smbclient //srv/sh</code></dt><dd>FTP-like prompt: <code>ls</code>, <code>get</code>, <code>put</code>, <code>lcd</code></dd>
      <dt><code>mount -t cifs</code></dt><dd><code>//srv/sh /mnt/sh -o username=u</code></dd>
      <dt><code>credentials=f</code></dt><dd>password in a <code>600</code> file, not on the command line</dd>
      <dt><code>cifs-utils</code></dt><dd>package needed for the mount</dd>
      <dt>SMB1</dt><dd>disabled by default; SMB 2 and 3 only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/12-05-sshfs.md %}">SSHFS</a></h3>
    <dl>
      <dt><code>sshfs u@host:dir mnt</code></dt><dd>mount over SSH, as a regular user</dd>
      <dt><code>sshfs host: mnt</code></dt><dd>mount your remote home</dd>
      <dt><code>fusermount -u mnt</code></dt><dd>unmount (<code>fusermount3</code> on some systems)</dd>
      <dt><code>-o reconnect</code></dt><dd>survive network drops</dd>
      <dt><code>-o idmap=user</code></dt><dd>remote files show up as yours</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/12-06-nfs.md %}">NFS</a></h3>
    <dl>
      <dt><code>mount -t nfs</code></dt><dd><code>srv:/srv/export /mnt/data</code></dd>
      <dt><code>sec=sys</code></dt><dd>default: trusts the client's user IDs</dd>
      <dt><code>sec=krb5p</code></dt><dd>Kerberos login plus encryption</dd>
      <dt>automount</dt><dd><code>x-systemd.automount</code> in fstab: mount on first access</dd>
      <dt><code>/etc/exports</code></dt><dd><code>/dir hosts(rw,sync)</code>, no space before <code>(</code></dd>
      <dt><code>exportfs -ra</code></dt><dd>reload the exports on the server</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/12-07-cloud-storage.md %}">Cloud storage</a></h3>
    <dl>
      <dt>FUSE</dt><dd>filesystem served by a user-space program</dd>
      <dt><code>rclone config</code></dt><dd>set up a remote once</dd>
      <dt><code>rclone mount r:b dir</code></dt><dd>mount bucket <code>b</code> as a directory</dd>
      <dt><code>rclone sync</code></dt><dd>one-way mirror, like <code>rsync --delete</code></dd>
      <dt>AFS</dt><dd>fast and secure, but needs Kerberos</dd>
      <dt>TLS</dt><dd>how cloud access stays secure without Kerberos</dd>
    </dl>
  </section>
</div>

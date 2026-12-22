---
title: "Cheat sheet"
order: 11
level: vfs
summary: "Section 30 on one page: the VFS layer, its four objects, superblocks, inodes, dentries, path lookup, files, mounts and per-process structures."
topics: ["cheat sheet"]
---

## VFS on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-01-one-interface.md %}">One interface</a></h3>
    <dl>
      <dt>VFS</dt><dd>one set of syscalls for every filesystem</dd>
      <dt>path of a read</dt><dd>syscall → VFS → filesystem → page cache → block layer</dd>
      <dt><code>vfs_read()</code></dt><dd><code>fs/read_write.c</code></dd>
      <dt><code>/proc/filesystems</code></dt><dd>filesystem types this kernel knows</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-02-unix-filesystem-model.md %}">Unix filesystem model</a></h3>
    <dl>
      <dt>file</dt><dd>a stream of bytes</dd>
      <dt>directory</dt><dd>a file that maps names to inodes</dd>
      <dt>inode</dt><dd>everything about a file except its name</dd>
      <dt>superblock</dt><dd>everything about one mounted filesystem</dd>
      <dt>mount point</dt><dd>where one filesystem is grafted into the tree</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-03-vfs-objects.md %}">VFS objects</a></h3>
    <dl>
      <dt><code>super_block</code> + <code>super_operations</code></dt><dd>a mounted filesystem</dd>
      <dt><code>inode</code> + <code>inode_operations</code></dt><dd>a file or directory</dd>
      <dt><code>dentry</code> + <code>dentry_operations</code></dt><dd>a name in a path</dd>
      <dt><code>file</code> + <code>file_operations</code></dt><dd>an open file</dd>
      <dt>ops tables</dt><dd>structs of function pointers: OO in C</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-04-superblocks.md %}">Superblocks</a></h3>
    <dl>
      <dt>header</dt><dd><code>include/linux/fs/super_types.h</code></dd>
      <dt>key methods</dt><dd><code>alloc_inode</code>, <code>evict_inode</code>, <code>sync_fs</code>, <code>statfs</code></dd>
      <dt>mounting</dt><dd><code>fs_context</code>: <code>init_fs_context</code> → <code>get_tree</code> → <code>fill_super</code></dd>
      <dt><code>stat -f /</code></dt><dd>what <code>statfs</code> returns</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-05-inodes.md %}">Inodes</a></h3>
    <dl>
      <dt><code>i_ino</code>, <code>i_mode</code>, <code>i_size</code></dt><dd>number, type and permissions, size</dd>
      <dt><code>i_op</code> / <code>i_fop</code></dt><dd>inode methods / methods for opened files</dd>
      <dt><code>i_mapping</code></dt><dd>the file's pages in the page cache</dd>
      <dt><code>mnt_idmap</code></dt><dd>first argument of most methods: idmapped mounts</dd>
      <dt><code>/proc/sys/fs/inode-nr</code></dt><dd>inodes in memory, and unused ones</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-06-dentries.md %}">Dentries</a></h3>
    <dl>
      <dt>used</dt><dd>points to an inode, someone holds it</dd>
      <dt>unused</dt><dd>points to an inode, cached for reuse</dd>
      <dt>negative</dt><dd>remembers that a name does not exist</dd>
      <dt><code>d_lockref</code></dt><dd>lock and reference count in one word</dd>
      <dt><code>d_revalidate</code></dt><dd>network filesystems check a cached name is still valid</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-07-path-lookup.md %}">Path lookup</a></h3>
    <dl>
      <dt>dcache</dt><dd>hash table of dentries, plus an LRU</dd>
      <dt>RCU-walk</dt><dd>fast lookup without taking references</dd>
      <dt>REF-walk</dt><dd>fallback that takes locks and references</dd>
      <dt><code>openat2()</code> <code>RESOLVE_*</code></dt><dd>restrict how a path may be resolved</dd>
      <dt><code>/proc/sys/fs/dentry-state</code></dt><dd>dentries in memory, and unused ones</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-08-files.md %}">Files</a></h3>
    <dl>
      <dt><code>struct file</code></dt><dd>one per <code>open()</code>: position, mode, ops</dd>
      <dt><code>f_path</code>, <code>f_inode</code></dt><dd>what it points at</dd>
      <dt><code>f_pos</code></dt><dd>the offset, shared after <code>fork()</code></dd>
      <dt><code>read_iter</code> / <code>write_iter</code></dt><dd>the main I/O methods today</dd>
      <dt><code>unlocked_ioctl</code>, <code>mmap</code>, <code>poll</code></dt><dd>other common methods</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-09-mounts-and-types.md %}">Mounts &amp; types</a></h3>
    <dl>
      <dt><code>file_system_type</code></dt><dd>one per filesystem type, <code>register_filesystem()</code></dd>
      <dt><code>struct mount</code> / <code>vfsmount</code></dt><dd>one per mount</dd>
      <dt>new mount API</dt><dd><code>fsopen</code> → <code>fsconfig</code> → <code>fsmount</code> → <code>move_mount</code></dd>
      <dt><code>findmnt</code></dt><dd>the mount tree, with propagation</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/30-10-per-process.md %}">Per-process data</a></h3>
    <dl>
      <dt><code>files_struct</code></dt><dd>the fd table, shared with <code>CLONE_FILES</code></dd>
      <dt><code>fs_struct</code></dt><dd>root, current directory, umask; shared with <code>CLONE_FS</code></dd>
      <dt><code>nsproxy-&gt;mnt_ns</code></dt><dd>the mount namespace</dd>
      <dt><code>/proc/PID/fd</code>, <code>fdinfo</code></dt><dd>open files and their offsets</dd>
      <dt><code>/proc/PID/mountinfo</code></dt><dd>what this process sees mounted</dd>
    </dl>
  </section>
</div>

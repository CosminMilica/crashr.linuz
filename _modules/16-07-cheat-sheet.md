---
title: "Cheat sheet"
order: 7
level: building-software
summary: "Section 16 on one page: build steps, configure options, make targets, patches and build errors."
topics: ["cheat sheet"]
---

## Building software on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/16-01-build-systems.md %}">Build systems</a></h3>
    <dl>
      <dt>4 steps</dt><dd>unpack, configure, build, install</dd>
      <dt><code>./configure</code></dt><dd>GNU autotools, then <code>make</code></dd>
      <dt><code>cmake -B build</code></dt><dd>CMake; <code>cmake --build build</code></dd>
      <dt><code>meson setup build</code></dt><dd>Meson; <code>meson compile -C build</code></dd>
      <dt><code>build-essential</code></dt><dd>Debian, Ubuntu compiler toolchain</dd>
      <dt><code>development-tools</code></dt><dd>Fedora groups, with <code>c-development</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/16-02-unpacking-source.md %}">Unpacking source</a></h3>
    <dl>
      <dt><code>tar tf pkg.tar.xz</code></dt><dd>list first, any compression</dd>
      <dt><code>tar xf pkg.tar.xz</code></dt><dd>extract</dd>
      <dt>loose files</dt><dd>extract into a new empty directory</dd>
      <dt><code>/etc/...</code>, <code>../</code></dt><dd>suspicious archive: delete it</dd>
      <dt><code>README</code>, <code>INSTALL</code></dt><dd>read before building</dd>
      <dt><code>.o</code> in the tree</dt><dd>run <code>make clean</code> first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/16-03-autoconf.md %}">configure</a></h3>
    <dl>
      <dt><code>--prefix=dir</code></dt><dd>install under <code>dir</code>; default <code>/usr/local</code></dd>
      <dt><code>--help</code></dt><dd>every option the package has</dd>
      <dt><code>--disable-shared</code></dt><dd>static libraries only</dd>
      <dt><code>CPPFLAGS=-Idir</code></dt><dd>extra header directory, <code>-DX</code> macro</dd>
      <dt><code>LDFLAGS=-Ldir</code></dt><dd>extra library directory; add <code>-Wl,-rpath=dir</code></dd>
      <dt><code>../configure</code></dt><dd>build in a separate directory</dd>
      <dt><code>config.log</code></dt><dd><code>G</code>, then <code>?</code> back to the last check</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/16-03-autoconf.md %}">make and packaging</a></h3>
    <dl>
      <dt><code>make -j8</code></dt><dd>8 jobs in parallel; match your cores</dd>
      <dt><code>make check</code></dt><dd>run the tests</dd>
      <dt><code>make -n install</code></dt><dd>dry run of the install</dd>
      <dt><code>make clean</code></dt><dd>remove built files; <code>distclean</code> also configure's</dd>
      <dt><code>make install-strip</code></dt><dd>install without debug symbols</dd>
      <dt><code>DESTDIR=dir</code></dt><dd>install into a staging tree</dd>
      <dt><code>checkinstall</code></dt><dd>turn <code>make install</code> into a <code>.deb</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/16-03-autoconf.md %}">pkg-config</a></h3>
    <dl>
      <dt><code>--cflags --libs zlib</code></dt><dd>flags to build with zlib</dd>
      <dt><code>--modversion zlib</code></dt><dd>installed version</dd>
      <dt><code>--list-all</code></dt><dd>every library it knows</dd>
      <dt><code>.pc</code> file</dt><dd>comes with the <code>-dev</code> / <code>-devel</code> package</dd>
      <dt><code>PKG_CONFIG_PATH</code></dt><dd>extra <code>.pc</code> directories</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/16-04-where-to-install.md %}">Where to install</a></h3>
    <dl>
      <dt><code>/usr/local</code></dt><dd>yours; upgrades leave it alone</dd>
      <dt><code>/opt/name</code></dt><dd>one directory per package</dd>
      <dt><code>$HOME/.local</code></dt><dd>just for you, no root</dd>
      <dt><code>/usr</code></dt><dd>the package manager's: never install over it</dd>
      <dt><code>dpkg -S</code> / <code>rpm -qf</code></dt><dd>which package owns a file</dd>
      <dt><code>sudo ldconfig</code></dt><dd>after installing shared libraries</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/16-05-patches.md %}">Patches</a></h3>
    <dl>
      <dt><code>---</code> / <code>+++</code></dt><dd>old / new file paths</dd>
      <dt><code>-p1</code></dt><dd>strip <code>a/</code>; run from the tree's top</dd>
      <dt><code>--dry-run</code></dt><dd>check without changing files</dd>
      <dt><code>patch -p1 &lt; f</code></dt><dd>apply</dd>
      <dt><code>patch -R -p1 &lt; f</code></dt><dd>undo</dd>
      <dt><code>.rej</code></dt><dd>hunks that failed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/16-06-build-errors.md %}">Build errors</a></h3>
    <dl>
      <dt><code>***</code></dt><dd>real failure: stop and look</dd>
      <dt><code>(ignored)</code></dt><dd>harmless, carry on</dd>
      <dt>first error</dt><dd>compiler line above the first <code>make[N]: ***</code></dd>
      <dt><code>No such file</code></dt><dd>header missing: install the <code>-dev</code> package</dd>
      <dt><code>apt-file search</code></dt><dd>which package has a file; Fedora <code>dnf provides</code></dd>
      <dt><code>man 3 func</code></dt><dd>which <code>#include</code> a function needs</dd>
    </dl>
  </section>
</div>

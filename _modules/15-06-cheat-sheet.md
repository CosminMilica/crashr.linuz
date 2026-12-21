---
title: "Cheat sheet"
order: 6
level: dev-tools
summary: "Section 15 on one page: compiler, libraries, make, scripts and Java."
topics: ["cheat sheet"]
---

## Dev tools on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-01-c-compiler.md %}">Compiling C</a></h3>
    <dl>
      <dt><code>cc -o p p.c</code></dt><dd>compile and link one file into <code>p</code></dd>
      <dt><code>cc -c f.c</code></dt><dd>compile only, into <code>f.o</code></dd>
      <dt><code>cc -o p a.o b.o</code></dt><dd>link object files</dd>
      <dt><code>gcc</code> / <code>clang</code></dt><dd>the two compilers; <code>cc</code> is usually gcc</dd>
      <dt><code>build-essential</code></dt><dd>Debian/Ubuntu package with the tools</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-01-c-compiler.md %}">Linking libraries</a></h3>
    <dl>
      <dt><code>-lfoo</code></dt><dd>link <code>libfoo.so</code> or <code>libfoo.a</code>, after the objects</dd>
      <dt><code>-Ldir</code></dt><dd>search <code>dir</code> at link time</dd>
      <dt><code>-Wl,-rpath=dir</code></dt><dd>search <code>dir</code> at every start</dd>
      <dt>undefined reference</dt><dd>a library or object file is missing</dd>
      <dt><code>nm --defined-only</code></dt><dd>what a library provides</dd>
      <dt><code>.a</code> / <code>.so</code></dt><dd>static, copied in / shared, loaded at run time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-01-c-compiler.md %}">Shared libraries</a></h3>
    <dl>
      <dt><code>ldd prog</code></dt><dd>libraries a program needs, and where they are</dd>
      <dt><code>ld.so</code></dt><dd>the dynamic linker that loads them</dd>
      <dt>search order</dt><dd><code>LD_LIBRARY_PATH</code>, RUNPATH, cache, <code>/lib</code> <code>/usr/lib</code></dd>
      <dt><code>/etc/ld.so.conf</code></dt><dd>directories for the cache</dd>
      <dt><code>ldconfig</code></dt><dd>rebuild <code>/etc/ld.so.cache</code>; <code>-p</code> lists it</dd>
      <dt><code>LD_LIBRARY_PATH</code></dt><dd>avoid; only in a wrapper script</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-01-c-compiler.md %}">Headers</a></h3>
    <dl>
      <dt><code>/usr/include</code></dt><dd>default header directory</dd>
      <dt><code>-Idir</code></dt><dd>also look for headers in <code>dir</code></dd>
      <dt><code>-dev</code> / <code>-devel</code></dt><dd>packages that carry a library's headers</dd>
      <dt><code>-DNAME=val</code></dt><dd>define a macro, like <code>#define</code></dd>
      <dt><code>#ifdef</code> … <code>#endif</code></dt><dd>code kept only if a macro is defined</dd>
      <dt><code>cc -E</code></dt><dd>show the preprocessor's output</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-02-make.md %}">make</a></h3>
    <dl>
      <dt><code>target: deps</code></dt><dd>a rule; the recipe follows on lines that start with a tab</dd>
      <dt><code>make</code></dt><dd>build the first target</dd>
      <dt><code>make -n</code></dt><dd>show the commands, run nothing</dd>
      <dt><code>make CC=clang</code></dt><dd>override a macro</dd>
      <dt><code>make -f file</code></dt><dd>use another Makefile</dd>
      <dt>missing separator</dt><dd>spaces where a tab should be</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-02-make.md %}">Makefile variables</a></h3>
    <dl>
      <dt><code>CFLAGS</code></dt><dd>compiler options</dd>
      <dt><code>CPPFLAGS</code></dt><dd>preprocessor options, <code>-I</code> <code>-D</code></dd>
      <dt><code>LDFLAGS</code> / <code>LDLIBS</code></dt><dd>linker options / libraries</dd>
      <dt><code>$@</code> <code>$&lt;</code> <code>$^</code></dt><dd>target, first dependency, all dependencies</dd>
      <dt><code>clean</code> <code>install</code></dt><dd>usual targets; <code>make -n install</code> first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-03-lex-and-yacc.md %}">Lex &amp; Yacc</a></h3>
    <dl>
      <dt><code>flex</code></dt><dd>Lex: text to tokens, from a <code>.l</code> file</dd>
      <dt><code>bison</code></dt><dd>Yacc: tokens checked against a grammar, from <code>.y</code></dd>
      <dt><code>bison -y</code></dt><dd>Yacc-compatible output</dd>
      <dt><code>-lfl</code> / <code>-ly</code></dt><dd>their helper libraries, if needed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-04-scripting-languages.md %}">Scripts</a></h3>
    <dl>
      <dt><code>#!/usr/bin/env python3</code></dt><dd>run the first <code>python3</code> in <code>PATH</code></dd>
      <dt>one argument</dt><dd>everything after the path is passed as one</dd>
      <dt>required file not found</dt><dd>wrong interpreter path, or Windows line endings</dd>
      <dt><code>python3 -m venv</code></dt><dd>a private place for pip packages</dd>
      <dt><code>perl -pi -e</code></dt><dd>edit a file in place</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/15-05-java.md %}">Java</a></h3>
    <dl>
      <dt><code>javac X.java</code></dt><dd>compile to <code>X.class</code> (JDK)</dd>
      <dt><code>java X</code></dt><dd>run class <code>X</code>, no <code>.class</code> suffix</dd>
      <dt><code>java -jar a.jar</code></dt><dd>run a packaged program</dd>
      <dt><code>jar tf a.jar</code></dt><dd>list a jar, like <code>tar</code></dd>
      <dt><code>JAVA_HOME</code></dt><dd>where Java is installed</dd>
      <dt><code>CLASSPATH</code> / <code>-cp</code></dt><dd>where classes are searched</dd>
    </dl>
  </section>
</div>

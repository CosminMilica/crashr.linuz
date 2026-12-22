---
title: "Cheat sheet"
order: 10
level: devices-and-modules
summary: "Section 34 on one page: device types, writing, building, loading and configuring modules, exports, the device model, sysfs and uevents."
topics: ["cheat sheet"]
---

## Devices & modules on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-01-device-types.md %}">Device types</a></h3>
    <dl>
      <dt>block / char / network</dt><dd>the three classic kinds of device</dd>
      <dt><code>dev_t</code></dt><dd>12-bit major + 20-bit minor</dd>
      <dt><code>/proc/devices</code></dt><dd>registered majors</dd>
      <dt><code>misc_register()</code></dt><dd>the easy way to get a char device</dd>
      <dt><code>mm/char-mem.c</code></dt><dd><code>/dev/null</code>, <code>/dev/zero</code> and friends</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-02-a-real-module.md %}">A real module</a></h3>
    <dl>
      <dt><code>module_init</code> / <code>module_exit</code></dt><dd>entry and exit functions</dd>
      <dt><code>__init</code> / <code>__exit</code></dt><dd>code thrown away after use</dd>
      <dt><code>MODULE_LICENSE("GPL")</code></dt><dd>anything else taints the kernel</dd>
      <dt><code>pr_fmt</code></dt><dd>prefix for every <code>pr_*</code> message</dd>
      <dt><code>/proc/sys/kernel/tainted</code></dt><dd>taint bits, decoded in <code>tainted-kernels.rst</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-03-building-and-installing.md %}">Building &amp; installing</a></h3>
    <dl>
      <dt><code>obj-m += foo.o</code></dt><dd>build <code>foo.ko</code></dd>
      <dt><code>tristate</code></dt><dd>Kconfig option: y, m or n</dd>
      <dt><code>make -C …/build M=$PWD</code></dt><dd>out-of-tree build</dd>
      <dt><code>make modules_install</code></dt><dd>install to <code>/lib/modules/&lt;ver&gt;/</code></dd>
      <dt><code>depmod</code></dt><dd>writes <code>modules.dep</code> and the alias files</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-04-loading.md %}">Loading</a></h3>
    <dl>
      <dt><code>modprobe</code></dt><dd>load with dependencies, aliases and options</dd>
      <dt><code>insmod</code> / <code>rmmod</code></dt><dd>load or unload one file</dd>
      <dt><code>finit_module()</code></dt><dd>the syscall behind them</dd>
      <dt><code>load_module()</code></dt><dd>check, copy, relocate, resolve symbols, run init</dd>
      <dt><code>lsmod</code>, <code>modinfo</code></dt><dd>what is loaded, what a module is</dd>
      <dt><code>/etc/modprobe.d/</code></dt><dd>options, blacklists, aliases</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-05-params-and-exports.md %}">Params &amp; exports</a></h3>
    <dl>
      <dt><code>module_param(name, type, perm)</code></dt><dd>a load-time option</dd>
      <dt><code>/sys/module/&lt;m&gt;/parameters/</code></dt><dd>read or change it later</dd>
      <dt><code>mod.param=</code></dt><dd>set it on the kernel command line</dd>
      <dt><code>EXPORT_SYMBOL_GPL</code></dt><dd>usable by GPL modules only</dd>
      <dt><code>EXPORT_SYMBOL_NS_GPL</code></dt><dd>plus <code>MODULE_IMPORT_NS("NS")</code> in the user</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-06-device-model.md %}">The device model</a></h3>
    <dl>
      <dt><code>struct device</code></dt><dd>one per device</dd>
      <dt><code>struct device_driver</code></dt><dd>one per driver</dd>
      <dt><code>bus_type</code></dt><dd><code>match</code> pairs them, then <code>probe</code> runs</dd>
      <dt><code>class</code></dt><dd>groups devices by what they do (net, block, input)</dd>
      <dt><code>struct kobject</code></dt><dd>the plumbing underneath every one of them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-07-ktypes-ksets-refs.md %}">Ktypes, ksets &amp; refs</a></h3>
    <dl>
      <dt><code>kobj_type</code></dt><dd><code>release</code>, <code>sysfs_ops</code>, <code>default_groups</code></dd>
      <dt><code>kset</code></dt><dd>a collection of kobjects, also a sysfs directory</dd>
      <dt><code>kobject_get</code> / <code>kobject_put</code></dt><dd>take and drop a reference</dd>
      <dt><code>kref</code></dt><dd>generic refcount with a release function</dd>
      <dt><code>release</code></dt><dd>must free the object, never skip it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-08-sysfs.md %}">sysfs</a></h3>
    <dl>
      <dt><code>/sys</code></dt><dd>the kobject tree, one value per file</dd>
      <dt><code>DEVICE_ATTR_RO</code> / <code>_RW</code></dt><dd>declare an attribute</dd>
      <dt><code>sysfs_emit()</code></dt><dd>write the value in <code>show</code></dd>
      <dt><code>ATTRIBUTE_GROUPS</code>, <code>dev_groups</code></dt><dd>attributes created with the device</dd>
      <dt>kernfs</dt><dd>the filesystem code sysfs is built on</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/34-09-uevents.md %}">Uevents</a></h3>
    <dl>
      <dt><code>kobject_uevent()</code></dt><dd><code>KOBJ_ADD</code>, <code>REMOVE</code>, <code>CHANGE</code>, <code>BIND</code>…</dd>
      <dt>netlink</dt><dd><code>NETLINK_KOBJECT_UEVENT</code> carries it to udevd</dd>
      <dt><code>MODALIAS</code></dt><dd>lets udev <code>modprobe</code> the right driver</dd>
      <dt><code>uevent</code> file</dt><dd>write <code>change</code> to replay an event</dd>
      <dt><code>udevadm monitor --kernel</code></dt><dd>watch events live</dd>
    </dl>
  </section>
</div>

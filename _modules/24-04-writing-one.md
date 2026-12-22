---
title: "Writing one"
order: 4
level: interrupts
summary: "A real small handler from drivers/rtc/, then your own simplified version: shared lines, the status register check, dev_id, and what a handler must not do."
topics: ["shared IRQ", "dev_id", "rtc-pl031", "status register"]
takeaways:
  - "Nearly every handler has one shape: read status, return `IRQ_NONE` if not yours, acknowledge the device, do the minimum, return."
  - "Forgetting to clear the device's interrupt makes a level-triggered line fire again the instant you return."
  - "In the handler use `spin_lock()`; code outside that takes the same lock needs `spin_lock_irqsave()` or the handler can deadlock."
  - "Register the handler after its state is ready and enable device interrupts last, because the handler may run at once."
  - "A handler can't call `mutex_lock()` or `kmalloc(GFP_KERNEL)`; use `GFP_ATOMIC`, or a threaded handler for slow buses like I2C."
---

## A real one

The ARM PL031 real-time clock has an alarm: you set a time, and when the clock reaches it the chip raises an interrupt. Its driver is `drivers/rtc/rtc-pl031.c`. The handler is short enough to read in one go (trimmed):

```c
/* simplified from drivers/rtc/rtc-pl031.c */
static irqreturn_t pl031_interrupt(int irq, void *dev_id)
{
	struct pl031_local *ldata = dev_id;
	unsigned long rtcmis = readl(ldata->base + RTC_MIS);

	if (rtcmis & RTC_BIT_AI) {
		writel(RTC_BIT_AI, ldata->base + RTC_ICR);
		rtc_update_irq(ldata->rtc, 1, RTC_AF | RTC_IRQF);
		return IRQ_HANDLED;
	}
	return IRQ_NONE;
}
```

Walk through it:

| Line | What it does |
|---|---|
| `dev_id` cast | gets back the pointer the driver registered: all the state for this one clock |
| `readl(... RTC_MIS)` | reads the **masked interrupt status** register: "which events are pending?" |
| `if (rtcmis & RTC_BIT_AI)` | is the alarm bit set? If not, this interrupt is somebody else's |
| `writel(... RTC_ICR)` | writes the **interrupt clear** register: the device lowers its line. Without this, a level-triggered interrupt fires again the instant you return |
| `rtc_update_irq()` | tells the RTC core "alarm fired"; it wakes whoever is reading `/dev/rtc0` |
| return | `IRQ_HANDLED` or `IRQ_NONE` |

Nearly every handler has this shape: **read status, bail out if it isn't yours, acknowledge the device, do the minimum, return**. The registration is one call in the probe function, in the same file: `request_irq(adev->irq[0], pl031_interrupt, vendor->irqflags, "rtc-pl031", ldata)`.

## Your own, simplified

A made-up device, `foo`, with one status register. This is the skeleton to copy:

```c
/* a made-up driver, simplified */
struct foo {
	void __iomem *base;
	spinlock_t lock;
	u32 rx_count;
};

static irqreturn_t foo_irq(int irq, void *dev_id)
{
	struct foo *foo = dev_id;
	u32 st = readl(foo->base + FOO_STATUS);

	if (!(st & FOO_IRQ_PENDING))
		return IRQ_NONE;            /* shared line: not ours */

	writel(st, foo->base + FOO_STATUS_CLEAR);   /* acknowledge */
	spin_lock(&foo->lock);
	foo->rx_count++;
	spin_unlock(&foo->lock);
	return IRQ_HANDLED;
}

static int foo_probe(struct platform_device *pdev)
{
	/* ...map registers, get irq with platform_get_irq()... */
	return devm_request_irq(&pdev->dev, irq, foo_irq,
				IRQF_SHARED, "foo", foo);
}
```

Things the example gets right, and what goes wrong if you skip them:

| Rule | Why |
|---|---|
| use `devm_request_irq()` | the kernel frees the line on unbind, so no leak on an error path |
| pass your device struct as `dev_id` | needed by `IRQF_SHARED`, and it is your state |
| read status first, return `IRQ_NONE` if not yours | on a shared line your handler is called for the other device's interrupts too |
| acknowledge before returning | otherwise a level-triggered line storms |
| `spin_lock()`, not `spin_lock_irqsave()` | inside a handler on this line, the line is already masked on this CPU |
| **but** code outside the handler that takes the same lock uses `spin_lock_irqsave()` | or the handler can interrupt the lock holder on the same CPU and spin forever: a deadlock |

The last two rows are the heart of locking with interrupts. Section 27 comes back to them.

> **Note:** Register the handler **after** the device state it uses is ready. The moment `request_irq()` returns (or even before it does, on a shared line), the handler may run. Enabling interrupts in the device itself is best the very last step of `probe`.

## What a handler cannot do

It runs in interrupt context, so it can't call anything that may sleep: no `mutex_lock()`, no `kmalloc(GFP_KERNEL)`, no copying to user memory, no I2C or SPI transfer that waits for a completion. Use `GFP_ATOMIC` for memory. If you need to sleep, use a threaded handler ([Registering]({{ site.baseurl }}{% link _modules/24-03-registering.md %})). The next module explains why.

The rtc-pcf8523 driver is the threaded kind: its chip sits on an I2C bus, whose access sleeps, so it passes `handler = NULL` to `devm_request_threaded_irq()` in `drivers/rtc/rtc-pcf8523.c`. The same status-check-and-acknowledge shape, running in a thread.

## Try it

You can watch a real RTC interrupt without writing any C. Most systems with an RTC give you an alarm on `/sys/class/rtc/rtc0/wakealarm`. Set one 5 seconds ahead and see the counter move (needs root; the exact IRQ name depends on your RTC):

```
$ grep -i rtc /proc/interrupts
  8:          0          0   IO-APIC   8-edge      rtc0
# echo 0 > /sys/class/rtc/rtc0/wakealarm
# echo +5 > /sys/class/rtc/rtc0/wakealarm
$ sleep 6; grep -i rtc /proc/interrupts
  8:          1          0   IO-APIC   8-edge      rtc0
```

Each alarm shows up as one tick on one CPU. In a container the alarm interrupt may be absent: this is for a laptop or your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})).

Count the lines on your machine that have at least one handler registered:

```
$ ls /sys/kernel/irq/*/actions | wc -l
34
```

> **Key idea:** a handler reads the device's status, returns `IRQ_NONE` if the interrupt is not its own, acknowledges the device, does the minimum and returns. On a shared line, `dev_id` and that status check are what make it safe.

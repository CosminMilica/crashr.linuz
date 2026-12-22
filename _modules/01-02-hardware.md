---
title: "Hardware"
order: 2
level: introduction
summary: "CPU, main memory and devices: the parts the kernel manages for everyone else."
topics: ["CPU", "RAM", "devices"]
takeaways:
  - "Main memory is a huge store of bits, and the kernel, every process and all device I/O live there as bits."
  - "The CPU only operates on memory: it reads instructions and data, then writes results back."
  - "A state is one particular arrangement of bits, but in practice we describe it in words like \"waiting for input\"."
  - "An image is one actual arrangement of bits, which is why `vmlinuz` is called the compressed kernel image."
---

## 1. Main memory and the CPU

Of all the hardware in a computer, **main memory** (RAM) matters most. At its rawest, it is a huge storage area full of 0s and 1s. Each 0 or 1 is a **bit**.

Everything that runs lives in memory as bits:

- the running **kernel** and every **process** are just large collections of bits
- all **input and output** from devices passes through memory, also as bits

The **CPU** is simply an operator on memory: it reads instructions and data from memory, and writes the results back.

## 2. State

You will often hear about the **state** of memory, of a process or of the kernel. Strictly speaking, a state is one particular arrangement of bits. With four bits of memory, for example, these are three different states:

```
0110
0001
1011
```

A single process can easily be millions of bits, so nobody describes it bit by bit. Instead, we describe what it is doing right now:

- "The process is waiting for input."
- "The process is in stage 2 of its startup."

> **Note:** because *state* usually means this abstract description, the word **image** is used for one actual arrangement of bits. That is where `vmlinuz` gets its name: it is the compressed Linux kernel image.

> **Key idea:** everything a computer does comes down to bits in memory that the CPU reads and writes. "State" is the human description of those bits.

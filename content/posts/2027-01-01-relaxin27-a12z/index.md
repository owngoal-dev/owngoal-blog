---
title: "From a Third-Party App to Physical Memory on A12Z"
date: "2027-01-01"
summary: "Arbitrary physical memory access on A12Z via videocodecd, AppleAVE2 and AGX."
---

On iPadOS 27.0 and 27.0.1, an ordinary third-party app on the four A12Z iPad Pro models can reach arbitrary physical memory. It exploits CVE-2026-114025 in the `ave.videoencoder` plugin inside `videocodecd` (the media codec daemon). It turns a bug in AppleAVE2, the kernel driver for the hardware video encoder, into a kernel slide leak and an 88-byte kernel write. It then builds a user page-table window that maps any physical page. This post describes the chain in [Relaxin27 v0.1.4](https://github.com/owngoal-dev/RelaxinWebsite/releases/tag/v0.1.4).

<p class="text-vuln">Affected: iPad8,9, iPad8,10, iPad8,11 and iPad8,12 on iPadOS 27.0 (24A437) and 27.0.1 (24A446).</p>

Fixed: iPadOS 27.2 and 26.7.2 close CVE-2026-114025, the entry bug the chain needs.

<figure class="sk"><div class="sk-paper"><ol class="sk-steps">
<li><strong>Third-party app</strong> <span>HEVC compression session</span></li>
<li><strong>videocodecd</strong> <span>out-of-bounds write, then read and write in the daemon</span></li>
<li><strong>AppleAVE2</strong> <span>kernel slide, 88-byte&nbsp;write to a chosen address</span></li>
<li><strong>AGX</strong> <span>page lock cleared, one&nbsp;page&nbsp;table entry written</span></li>
<li class="sk-goal"><strong>Physical memory</strong> <span>any page mapped from user space</span></li>
</ol></div><figcaption>A third-party app reaches any physical page in five steps, each giving the next one greater access.</figcaption></figure>

## The way in: videocodecd

On 27.0.1, the routine that stores `UserRPSForFaceTime` does not clamp the length of inner arrays such as `DeltaPOCS0Minus1`. The app creates an HEVC compression session and sets that array with an oversized count. The plugin then writes 16-bit values from `AVE_Session + 0xBF04` into the rest of the plugin session object. With 12,026 entries the write reaches the `AVE_FPS` pointer at `0x11CF0`.

`AVE_FPS` is the plugin's timing object, and `AVE_FPS::Add` stores 16 bytes into the slot it selects. The app points the session's `AVE_FPS` pointer at a fake timing object it builds inside a `VTMultiPassStorage`, a VideoToolbox object whose server-side address the app has leaked. One Encode call stores a chosen address in the fake object's slot, and a second call stores a chosen value at that address.

The app also places a fake CoreFoundation (the foundation library) string in a scratch `VTMultiPassStorage` and sets its data pointer and length. After the app changes two CoreFoundation globals, a string copy call reads the bytes at that pointer back to the app. The read stays inside the `videocodecd` address space.

## The kernel bug: a table that edits itself

AppleAVE2 stores the session's HEVC parameter sets in `PSInfo`, a structure inside its kernel client object `pClient`. `PSInfo` starts with a 32-bit descriptor count, followed by 21 16-byte descriptors and a 2,048-byte data area. Each descriptor holds a type, a layer, a signed offset relative to the data area, and a size.

```c
// AVE_PSInfo_Make, simplified
struct PSDescriptor {
    int32_t eType;
    int32_t layerID;
    int32_t iOffset;
    int32_t iSize;
};

prev = last.iOffset + last.iSize;
if (prev + (bits >> 3) >= 2049)
    return;
memmove((char *)psInfo + 340 + prev, src, bits >> 3);
(*psInfo)++;
```

- The driver does not check the sequence parameter set field `log2_max_pic_order_cnt_lsb_minus4` against its 0 to 12 range.
- The copy routine accepts the same `PSInfo` as source and destination and does not snapshot the count.
- `AVE_PSInfo_Make` does not reject a negative offset, a negative size, or a source outside the data area.
- The driver does not limit the count to the 21 descriptors the table holds.

The app sets that field far out of range, so the generated table then starts with a descriptor whose offset is `-2300`. That descriptor copies data chosen by the app over the table.

<figure class="sk"><div class="sk-paper"><div class="sk-mem">
<ol>
<li><strong>count</strong> <span>4 bytes</span></li>
<li><strong>descriptors</strong> <span>336 bytes</span></li>
<li><code>+340</code> <strong>data area</strong> <span>2,048 bytes</span></li>
</ol>
<p><code>prev &lt; 0</code></p>
<p><code>prev &gt;= 0</code></p>
</div></div><figcaption>The driver adds <code>prev</code> to the start of the <code>PSInfo</code> data area. A negative <code>prev</code> sends the copy backward, over the descriptors and the count that the loop is still reading.</figcaption></figure>

A negative `prev` makes the destination land inside `PSInfo`, including the table and the count. The copy loop re-reads the count after every `AVE_PSInfo_Make` call and scans the descriptors it finds. A 480-byte payload makes these changes in `pClient`:

| Destination | What is written | Why |
|---|---|---|
| `pClient + 80` | `pClient + 0x1D30` | Point the ring slot at a fake ring object. |
| `pClient + 616` and `pClient + 624` | low and high halves of the target address | Form the 8-byte field at record `+64`. |
| `pClient + 636`, `+6996` and `+7000` | `0xfffffff1`, `0` and `0xfffffff1` | Keep the record's boundary field safe. |
| `pClient + 1521` | `0` | Stop teardown from overwriting `pClient + 636`. |
| `pClient + 7472` to `+7503` | target address, divisor 1, destination and null lock | Arm the fake ring. |
| `PSInfo` | final four-entry table | End the scan after the ring write is armed. |

The same payload copies the bytes between these destinations onto themselves.

### Kernel slide

The app leaks 40 bytes starting at `pClient + 48` through the HEVC configuration record (`hvcC`). The driver stores a static kernel pointer there, equal to the constant plus the per-boot kernel slide.

```c
slide = leaked - 0xFFFFFFF00ADBFA58
```

### One 88-byte record

The driver's ring writer computes its destination from the fake ring object and writes a fixed 88-byte record there. The ring object sets the divisor to 1, so the destination is the chosen address. The 8-byte field at `+64` of the record holds a value the app controls.

## From one record to physical memory

### Reading kernel memory with sysctl

Before the app maps `lowGlo` (a fixed low kernel data page), each kernel read uses one 88-byte record write. The record lands at `lowGlo + 0xe0` and sets `lowGlo + 0x120`, the pointer returned by the `hw.perflevel1.name` sysctl (the kernel parameter interface), to the target address. Calling that sysctl copies up to 64 bytes from any readable kernel address to the app.

These reads also walk the kernel physical map (pmap) to locate the graphics buffer descriptor, the kernel page-table entries and the first managed physical page. After the GPU unlocks `lowGlo`, the app maps that page and writes the pointer through the mapping, so later reads call the same sysctl and need no 88-byte write.

### Mapping pages through IOSurface

IOSurface is the kernel object for a shareable graphics buffer, and its descriptor records the physical pages that back it. Six 16-byte `AVE_FPS::Add` stores rewrite fields of the target descriptor and replace its page pointer with the descriptor page's physical address. An IOSurface mapping of the descriptor then gives the app a user mapping of that page. The app rewrites the descriptor to map any page whose protection class is `KERN_RW` (ordinary kernel-writable memory).

### Letting the GPU clear a lock

The PVH (pmap validation hash) table is a software ledger that records which pages are locked down, and the `lowGlo` page is one of them. AGX is Apple's GPU driver and firmware. The chain writes a small routine into padding of a GPU firmware page and changes the GPU hibernate hook to branch to it. It also points two GPU page-table entries at the `lowGlo` page and the PVH page, so the GPU reaches those pages through its own page tables without CPU pmap or Page Protection Layer (PPL) checks. The CPU code refuses any page whose protection class is not `KERN_RW`, so it never asks PPL to change a protected page.

The GPU runs four stages: a hook check, a page-table check, a read-only check of `lowGlo` and the old PVH value, and a fourth stage that writes `lowGlo + 0x120` and clears bit 59 of the PVH entry. After that the host confirms that the three lockdown bits are clear and remaps `lowGlo`.

### A page table the app can write

EL0 is the unprivileged exception level where the app runs. The chain reserves a 256 MiB anonymous mapping, finds a 32 MiB aligned chunk, and confirms an empty slot pair in the app's level-3 (L3) user page table. A GPU routine writes a self-referencing page table entry (PTE) into the app's own L3 page. An EL0 check confirms that the slot reads back the entry, and EL0 then writes `flags | pa` into the slot, where `flags` are user page permissions and `pa` is any physical address. Mapping a 16 KiB physical page into a free window slot backs physical and kernel read and write.

<figure class="sk"><div class="sk-paper"><div class="sk-pt">
<div class="sk-card"><strong>The app's L3 page table</strong><ul>
<li aria-hidden="true"></li>
<li>points to itself <span>written by the GPU, once</span></li>
<li><code>flags | pa</code> <span>written by the app</span></li>
<li aria-hidden="true"></li>
</ul></div>
<div class="sk-card sk-goal"><strong>Any physical page</strong><span>16 KiB</span></div>
</div></div><figcaption>The GPU writes one entry that points back to the app's own L3 page table, so the app can read and write the table. From then on, the app maps any 16 KiB physical page by writing one more entry itself.</figcaption></figure>

PPL does not stop this step because the first entry is written by the GPU into the app's own user L3 page, and EL0 then writes its own L3 page without calling the kernel pmap. The chain never writes kernel text or read-only data and only strips pointer signatures from pointers it reads.

## After the run

The chain restores the GPU hook, the contents of `lowGlo`, the descriptor's page pointer and the temporary page-table entries, but several changes stay. The cleared bit 59, the routine bytes in GPU firmware padding, two GPU page-table entries, the redirected ring pointer of every read session, the remaining descriptor fields and the 256 MiB mapping stay. The first run only calibrates and needs a reboot before the full chain can run.

## Fixes

Apple fixed CVE-2026-114025 in the AVEVideoEncoder component in iPadOS 27.2 and 26.7.2. The advisory says an out-of-bounds write was addressed with improved input validation. This is the entry bug, so the chain stops there.

Apple fixed CVE-2026-145426 in the AVEVideoEncoder component in iPadOS and iOS 27.3 and in iPadOS 26.7.4. The advisory says an app may be able to cause unexpected system termination or write kernel memory. It is unconfirmed whether this is the kernel bug used here.

The driver needs four checks: a sequence parameter set field range of 0 to 12, distinct source and destination with a stable count, a non-negative offset and size with a source inside the data area and an overflow-safe `prev + size <= 2048`, and a count below 21.

# GATE CSE — Computer Networks Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this
file only records how the notes were planned, what each chapter must contain, and the shared
conventions every chapter follows.

## Syllabus (GATE CSE, Section 10) → chapter map

| Syllabus line | Chapter file |
|---|---|
| Principles of Layering | `01-layering.html` |
| Basics of switching (circuit, packet, virtual circuit) and performance metrics | `02-switching-performance.html` |
| Data link layer: error detection (+ framing, which GATE asks alongside it) | `03-error-detection-framing.html` |
| Flow control / ARQ (stop-and-wait, GBN, SR): asked every year under DLL + TCP flow control | `04-flow-control-arq.html` |
| Data link layer: Medium Access Control | `05-mac-protocols.html` |
| Data link layer: Ethernet (+ switches, bridges, ARP, domains) | `06-ethernet-lan.html` |
| Distance vector and link state routing | `07-routing.html` |
| IPv4: Fragmentation, CIDR notation, NAT (+ addressing, subnetting, header, ICMP, DHCP) | `08-ipv4.html` |
| TCP: flow control and congestion control (+ UDP, header, handshake, timers) | `09-transport-tcp-udp.html` |
| Socket API | `10-socket-api.html` |
| DNS and HTTP (+ ports and other application protocols, briefly) | `11-dns-http.html` |
| Revision: all formulas, constants, port/header tables, traps, mixed mock | `12-formula-sheet.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 1. Survey + decompose syllabus | the table above and the checklists below | done |
| 2. Design system | `assets/cn.css`, `assets/cn.js`, page template | done |
| 3. Exemplar chapter | `01-layering.html`, the quality bar for the rest | done |
| 4. Content chapters 02–11 | written against the checklists (02–04, 07–09, 11 sequentially; 05, 06, 10 by parallel agents) | done |
| 5. Hub + revision | `index.html`, `12-formula-sheet.html` | done |
| 6. QA | structural checker on all 12 pages, no console errors, every widget renders, light/dark render check, numbers re-derived by script | done |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, one-paragraph lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definitions → mechanism → SVG diagram → table → formula box → worked example → trap.
4. **Interactive widget(s)**: at least one calculator/simulator per chapter (vanilla JS, inline).
5. **Worked GATE-style problems**: 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set**: 8–15 questions with click-to-check MCQs and hidden solutions.
7. **Quick revision**: 10–20 bullet one-liners for the night before the exam.

## Content rules

- Accuracy over volume: every number (header sizes, limits, formulas) must be standard-textbook correct
  (Forouzan / Kurose-Ross / Tanenbaum). Where textbooks differ, say so and say which convention GATE uses.
- Do not attach a specific GATE year to a question unless certain; label them "GATE-style" or "PYQ pattern".
- Units: state when K = 1000 vs 1024. Data rates use powers of 10; memory/file sizes use what the question says.
- Every formula gets: the formula, what each symbol means, units, when it applies, and one worked use.
- Every chapter ends with traps: the mistakes that cost marks.

## Per-chapter checklists

### 01 · Layering
Why layering; service / interface / protocol; peer entities; encapsulation and PDUs; OSI 7 layers
(functions, PDU, devices, addressing); TCP/IP 4-layer and 5-layer hybrid; OSI vs TCP/IP; which layer
does what (error control, flow control, routing, framing, encryption, compression); devices by layer;
connection-oriented vs connectionless and reliable vs unreliable services; header overhead
numericals; where each protocol sits (ARP, ICMP, OSPF over IP, RIP over UDP, BGP over TCP, DHCP over
UDP); end-to-end principle; disadvantages of layering.

### 02 · Switching and performance
Circuit switching (setup / transfer / teardown; FDM/TDM slots; delay formula); message switching;
packet switching (datagram, store-and-forward); virtual circuit (VCI per link, label swapping, setup
signalling, state in routers); comparison table; delays: transmission, propagation, queueing,
processing; end-to-end delay over N hops; message split into packets (pipelining) with header overhead;
throughput and bottleneck link; bandwidth-delay product; RTT; utilization; traffic intensity; jitter;
packet loss; unit traps.

### 03 · Error detection and framing
Framing: character count, byte stuffing (FLAG/ESC), bit stuffing (01111110 flag, stuff after five 1s),
physical-layer violations; error types; Hamming distance and d+1 / 2d+1 rules; single parity, 2-D
parity; Internet checksum (16-bit 1's complement, wrap-around carry) with full example; CRC
(polynomial arithmetic, mod-2 division, which errors detected, generator properties, burst length r);
Hamming code (r parity bits: 2^r ≥ m + r + 1, positions, syndrome decoding).
Widgets: CRC long-division stepper, Hamming encoder/decoder, bit-stuffing tool, checksum calculator.

### 04 · Flow control and ARQ
Stop-and-wait (timeline, efficiency 1/(1+2a), with losses), sliding window, Go-Back-N (window
≤ 2^k − 1, cumulative ACK, retransmissions), Selective Repeat (window ≤ 2^(k−1), buffering, NAK),
sequence-number bits from bandwidth-delay product, optimal window size, throughput, piggybacking,
counting transmissions with every n-th packet lost.
Widget: sliding-window timeline animation with window/loss controls; efficiency calculator.

### 05 · MAC protocols
Channel allocation; Pure ALOHA (S = Ge^(−2G), 18.4%), Slotted ALOHA (S = Ge^(−G), 36.8%), vulnerable
time; CSMA 1-persistent / non-persistent / p-persistent; CSMA/CD (Tt ≥ 2Tp, minimum frame size,
efficiency 1/(1+6.44a), binary exponential back-off probability questions, jam signal); CSMA/CA
(IFS, RTS/CTS, NAV, hidden/exposed terminal); controlled access: reservation, polling, token passing
(token ring efficiency: early vs delayed token release, ring latency); channelization FDMA / TDMA /
CDMA (Walsh codes, chip sequences, decoding).
Widget: ALOHA throughput plot; back-off probability calculator; CSMA/CD min-frame calculator.

### 06 · Ethernet and LAN devices
IEEE 802.3 frame (preamble, SFD, DA, SA, type/length, data 46–1500, FCS), 64-byte minimum and 1518
maximum, padding; MAC addresses (unicast/multicast/broadcast bit); Manchester and differential
Manchester (baud = 2 × bit rate); 10Base-T style naming; Fast / Gigabit Ethernet; hubs, repeaters,
bridges, switches, routers, gateways; collision vs broadcast domain counting; transparent learning
bridge (backward learning, flooding, filtering); spanning tree (root bridge, root port, designated port,
blocked port); ARP (request broadcast, reply unicast, cache; which MAC goes in the frame across a
router); VLAN basics.
Widget: learning-switch simulator; collision/broadcast domain counter.

### 07 · Routing
Forwarding vs routing; static vs dynamic; Distance vector: Bellman-Ford equation, table exchange
iterations, good news fast / bad news slow, count-to-infinity worked example, split horizon, poisoned
reverse and their limits; RIP facts. Link state: hello, LSP flooding with sequence numbers and age,
Dijkstra with full table; OSPF facts; DV vs LS comparison (message complexity, convergence, robustness);
hierarchical routing, intra-AS vs inter-AS, BGP (path vector) in brief.
Widgets: Dijkstra stepper; distance-vector iteration stepper.

### 08 · IPv4
Address structure; classful ranges; private, loopback, limited/directed broadcast, 0.0.0.0; subnet mask;
subnetting (# subnets, # hosts = 2^h − 2); VLSM; CIDR notation, block properties, supernetting /
aggregation; longest-prefix match on forwarding tables; IPv4 header (every field, IHL × 4, offset × 8,
TTL, protocol numbers, header checksum recomputed per hop); fragmentation numericals (data multiple of 8,
offsets, MF, last fragment, total bytes, reassembly only at destination); NAT / NAPT table; ICMP (types,
ping, traceroute via TTL); ARP / DHCP (DORA) placement; IPv6 only as a side note.
Widgets: subnet / CIDR calculator; fragmentation calculator; longest-prefix-match tester.

### 09 · Transport: TCP and UDP
Multiplexing, ports, sockets 4-tuple; UDP header (8 B) and checksum with pseudo-header; TCP header
(every field; 20–60 B; flags); byte sequence numbers, ISN, SYN/FIN consume one number; 3-way handshake;
termination (4-way, half-close, TIME_WAIT = 2 MSL); state diagram; wrap-around time; window scaling;
flow control (rwnd, zero window, persist timer, silly window: Nagle and Clark); reliability (cumulative
ACK, delayed ACK, fast retransmit on 3 duplicate ACKs); RTT estimation (EWMA, Jacobson
RTO = SRTT + 4·RTTVAR, Karn's algorithm); congestion control (slow start, ssthresh, congestion
avoidance/AIMD, timeout vs 3-dup-ACK, Tahoe vs Reno), cwnd-evolution numericals, throughput = W/RTT,
TCP timers.
Widget: cwnd simulator with timeout / 3-dup-ACK events and plot.

### 10 · Socket API
Socket as endpoint; socket(), bind(), listen(), accept(), connect(), send()/recv(), sendto()/recvfrom(),
close()/shutdown(); TCP server and client call sequence with packets each call triggers (connect sends
SYN; accept returns a new socket); UDP sequence; blocking calls; backlog queue; ports and the 5-tuple;
iterative vs concurrent servers (fork per connection).
Widget: interactive client/server call sequence with packets on the wire.

### 11 · DNS and HTTP
DNS: namespace hierarchy, root / TLD / authoritative / local servers, iterative vs recursive resolution
with message counts, caching and TTL, resource records (A, AAAA, NS, CNAME, MX, PTR, SOA), UDP 53 (TCP
for zone transfers and large replies). HTTP: URL, request and response format, methods, status codes,
non-persistent vs persistent (with and without pipelining) and parallel connections with RTT formulas,
cookies, web cache / proxy, conditional GET (304), HTTP/1.0 vs 1.1 vs 2 in brief. Port table and
SMTP / POP3 / IMAP / FTP in brief.
Widget: page-load time calculator (objects × modes); DNS resolution animation.

### 12 · Formula sheet and revision
Every formula from 02–11 on one page; constants and header sizes; port numbers; protocol-to-layer and
transport table; top traps; mixed mock test (MCQ / MSQ / NAT).

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs`, `.app` wrapper and the script tag from `01-layering.html`.
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/cn.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3 id>`. TOC, sidebar, pager are auto-built.
- Components: `.callout.def|.tip|.trap|.exam|.note|.remember`, `.formula`, `.grid-2/.grid-3`, `.card`,
  `table.tbl` inside `.tbl-wrap`, `figure.diagram`, `.widget`, `.mcq[data-answer]`, `details.solution`,
  `.radar`, `.quick-rev`, `.steps`, `.bits`, `.chip`, `.kbd`.
- SVG: use classes `box c1…c6`, `txt small|mono|muted|bold|c1…c6`, `ln c1…c6 dash`, markers `url(#arr)` and `url(#arr-c1…c6)`.
  No hard-coded colours, so diagrams follow light/dark mode.

import type {
  CourseSyllabus,
  DeepVideoVisualType,
  ExplanationLanguage,
  NotebookDeepVideo,
  NotebookPdfPack,
  NotebookPptDeck,
  QuizQuestion,
  RecommendedSyllabusItem,
  ReferenceChunk,
  SyllabusPart,
  VideoLanguage,
  YouTubeVideo,
} from '../types/syllabus';

const SEARCH_COUNT_STORAGE_KEY = 'syllabusai_popular_searches_v1';

export const MOST_SEARCHED_SYLLABI: RecommendedSyllabusItem[] = [
  {
    id: 'rec-cn-cs501',
    subjectName: 'Computer Networks',
    courseCode: 'CS501',
    universityBranch: 'B.Tech CSE · Semester V',
    searchCount: 1420,
    summary:
      'OSI & TCP/IP Layers, Framing & Error Control, IPv4 Subnetting, Routing Protocols (OSPF/BGP), TCP Congestion Control, and DNS/HTTP.',
    rawSyllabusText: `CS501: COMPUTER NETWORKS
B.Tech Computer Science & Engineering (Semester V)

UNIT I: Network Architecture & Data Link Layer
1. OSI Reference Model & TCP/IP Protocol Suite
   - Encapsulation, layered services, physical media
2. Error Detection, Framing & Flow Control
   - CRC, Checksum, Stop-and-Wait, Go-Back-N, Selective Repeat ARQ
3. MAC Sublayer & Ethernet
   - CSMA/CD, CSMA/CA, IEEE 802.3 & 802.11 Wi-Fi

UNIT II: Network Layer & IP Routing
1. IPv4 Addressing, CIDR & Subnetting
   - Classless addressing, NAT, ARP, ICMP
2. Routing Algorithms
   - Distance Vector (Bellman-Ford), Link State (OSPF), BGP

UNIT III: Transport & Application Layers
1. TCP vs UDP & Congestion Control
   - 3-way handshake, AIMD, Slow Start, Fast Retransmit
2. Application Protocols
   - DNS resolution, HTTP/HTTPS, SMTP, DHCP`,
    units: [
      {
        title: 'Unit I: Network Architecture & Data Link Layer',
        topics: [
          {
            title: 'OSI Reference Model & TCP/IP Protocol Suite',
            subtopics: ['Layered encapsulation', 'OSI 7 layers vs TCP/IP 4 layers', 'Physical & switching basics'],
          },
          {
            title: 'Error Detection & Sliding Window ARQ',
            subtopics: ['CRC & Checksum', 'Stop-and-Wait ARQ', 'Go-Back-N & Selective Repeat'],
          },
          {
            title: 'MAC Sublayer & Wireless LANs',
            subtopics: ['CSMA/CD vs CSMA/CA', 'IEEE 802.3 Ethernet', 'Hidden station problem'],
          },
        ],
      },
      {
        title: 'Unit II: Network Layer & IP Routing',
        topics: [
          {
            title: 'IPv4 Addressing, CIDR & Subnetting',
            subtopics: ['Subnet masks & VLSM', 'NAT & DHCP', 'ARP and ICMP'],
          },
          {
            title: 'Routing Algorithms (OSPF, RIP, BGP)',
            subtopics: ['Distance Vector & count-to-infinity', 'Link State Dijkstra routing', 'Autonomous systems'],
          },
        ],
      },
      {
        title: 'Unit III: Transport & Application Layers',
        topics: [
          {
            title: 'TCP Handshake & Congestion Control',
            subtopics: ['3-way handshake', 'Slow start & AIMD', 'Flow control vs congestion control'],
          },
          {
            title: 'DNS, HTTP/HTTPS & Email Protocols',
            subtopics: ['Iterative vs recursive DNS', 'Persistent HTTP & TLS', 'SMTP & IMAP'],
          },
        ],
      },
    ],
  },
  {
    id: 'rec-dbms-cs403',
    subjectName: 'Database Management Systems',
    courseCode: 'CS403',
    universityBranch: 'B.Tech CSE / IT · Semester IV',
    searchCount: 1285,
    summary:
      'ER Diagrams, Relational Algebra, SQL Queries, Normalization (1NF–BCNF), B+ Tree Indexing, Transaction ACID Properties & Concurrency Control.',
    rawSyllabusText: `CS403: DATABASE MANAGEMENT SYSTEMS
B.Tech CSE / IT (Semester IV)

UNIT I: Data Modeling & Relational Algebra
1. Entity-Relationship (ER) & EER Models
   - Cardinality constraints, weak entities, ER-to-relational mapping
2. Relational Algebra & SQL Mastery
   - Selection, projection, joins, nested subqueries, views

UNIT II: Normalization & Indexing
1. Functional Dependencies & Normal Forms
   - Armstrong axioms, closure, 1NF, 2NF, 3NF, BCNF decomposition
2. File Organization & B+ Tree Indexing
   - Primary vs secondary indexes, B+ tree insertion/search

UNIT III: Transactions & Concurrency Control
1. ACID Properties & Serializability
   - Conflict & view serializability, precedence graphs
2. Locking & Recovery Protocols
   - Two-Phase Locking (2PL), Timestamp ordering, WAL & ARIES recovery`,
    units: [
      {
        title: 'Unit I: Data Modeling & Relational Algebra',
        topics: [
          {
            title: 'Entity-Relationship (ER) Modeling',
            subtopics: ['Strong vs weak entities', 'Cardinality ratios', 'Mapping ER diagrams to tables'],
          },
          {
            title: 'Relational Algebra & SQL Joins',
            subtopics: ['Select, Project, Division', 'Inner vs Outer Joins', 'Aggregate queries & GROUP BY'],
          },
        ],
      },
      {
        title: 'Unit II: Normalization & Indexing',
        topics: [
          {
            title: 'Functional Dependencies & BCNF',
            subtopics: ['Attribute closure', 'Lossless-join & dependency preservation', '1NF, 2NF, 3NF, BCNF'],
          },
          {
            title: 'B+ Tree Indexing & Hashing',
            subtopics: ['Dense vs sparse index', 'B+ tree node structure', 'Dynamic hashing'],
          },
        ],
      },
      {
        title: 'Unit III: Transactions & Concurrency Control',
        topics: [
          {
            title: 'ACID Properties & Conflict Serializability',
            subtopics: ['Schedule anomalies', 'Precedence graph test', 'Recoverable schedules'],
          },
          {
            title: 'Two-Phase Locking (2PL) & Crash Recovery',
            subtopics: ['Strict 2PL & deadlocks', 'Write-Ahead Logging (WAL)', 'Checkpointing'],
          },
        ],
      },
    ],
  },
  {
    id: 'rec-ml-ai601',
    subjectName: 'Machine Learning Foundations',
    courseCode: 'AI601',
    universityBranch: 'B.Tech AI & ML · Semester VI',
    searchCount: 1140,
    summary:
      'Supervised Regression, Bias-Variance Trade-off, Decision Trees, Support Vector Machines, K-Means Clustering & Backpropagation.',
    rawSyllabusText: `AI601: MACHINE LEARNING FOUNDATIONS
B.Tech AI & ML (Semester VI)

UNIT I: Supervised Learning & Linear Models
1. Linear Regression & Gradient Descent
   - Cost function MSE, normal equation, batch vs stochastic GD
2. Logistic Regression & Classification Metrics
   - Sigmoid, cross-entropy loss, precision/recall/F1, ROC-AUC

UNIT II: Trees, SVMs & Ensembles
1. Decision Trees & Random Forests
   - Entropy, Information Gain, Gini impurity, bagging & boosting
2. Support Vector Machines (SVM)
   - Maximum margin hyperplane, kernel trick (RBF, polynomial)

UNIT III: Unsupervised Learning & Neural Networks
1. K-Means Clustering & PCA
   - Elbow method, covariance matrix, eigenvalues dimensionality reduction
2. Multilayer Perceptrons & Backpropagation
   - Activation functions (ReLU/Sigmoid), chain rule gradients`,
    units: [
      {
        title: 'Unit I: Supervised Learning & Linear Models',
        topics: [
          {
            title: 'Linear Regression & Gradient Descent',
            subtopics: ['MSE cost function', 'Learning rate tuning', 'Bias-variance trade-off'],
          },
          {
            title: 'Logistic Regression & Evaluation Metrics',
            subtopics: ['Sigmoid & log-loss', 'Confusion matrix', 'Precision, Recall, ROC-AUC'],
          },
        ],
      },
      {
        title: 'Unit II: Trees, SVMs & Ensembles',
        topics: [
          {
            title: 'Decision Trees & Random Forests',
            subtopics: ['Entropy & Information Gain', 'Gini index', 'Bagging vs Gradient Boosting'],
          },
          {
            title: 'Support Vector Machines & Kernels',
            subtopics: ['Margin maximization', 'Soft-margin C parameter', 'RBF kernel trick'],
          },
        ],
      },
      {
        title: 'Unit III: Unsupervised Learning & Neural Networks',
        topics: [
          {
            title: 'K-Means Clustering & PCA',
            subtopics: ['Centroid updates', 'Covariance & eigenvectors', 'Dimensionality reduction'],
          },
          {
            title: 'Neural Networks & Backpropagation',
            subtopics: ['Forward pass', 'Chain rule gradient flow', 'Vanishing gradients & ReLU'],
          },
        ],
      },
    ],
  },
  {
    id: 'rec-coa-ec302',
    subjectName: 'Computer Organization & Architecture',
    courseCode: 'EC302',
    universityBranch: 'B.Tech CSE / ECE · Semester III',
    searchCount: 980,
    summary:
      'Instruction Set Architecture, Booth Multiplication, Datapath & Control Unit, Instruction Pipelining Hazards, and Cache Memory Mapping.',
    rawSyllabusText: `EC302: COMPUTER ORGANIZATION & ARCHITECTURE
B.Tech CSE / ECE (Semester III)

UNIT I: Processor Basics & Computer Arithmetic
1. Von Neumann Architecture & Addressing Modes
   - Instruction cycle, registers, immediate/direct/indirect addressing
2. Signed Arithmetic & Booth's Algorithm
   - Two's complement, Booth multiplication, IEEE 754 floating point

UNIT II: Control Unit & Pipelining
1. Hardwired vs Microprogrammed Control
   - Control signals, microinstructions
2. Instruction Pipelining & Hazards
   - 5-stage pipeline, structural/data/control hazards, forwarding

UNIT III: Memory Hierarchy & I/O
1. Cache Memory Mapping Techniques
   - Direct, Associative, Set-Associative mapping, hit ratio & AMAT
2. DMA & Interrupt-Driven I/O
   - Interrupt vectoring, cycle stealing DMA`,
    units: [
      {
        title: 'Unit I: Processor Basics & Computer Arithmetic',
        topics: [
          {
            title: 'Addressing Modes & Instruction Formats',
            subtopics: ['Zero/One/Two/Three address instructions', 'Immediate, indexed & relative modes'],
          },
          {
            title: "Booth's Multiplication & IEEE 754 Floating Point",
            subtopics: ['Signed binary multiplication', 'Single & double precision representation'],
          },
        ],
      },
      {
        title: 'Unit II: Control Unit & Pipelining',
        topics: [
          {
            title: 'Hardwired vs Microprogrammed Control',
            subtopics: ['Instruction fetch-decode-execute', 'Horizontal vs vertical microprogramming'],
          },
          {
            title: 'Pipelining & Pipeline Hazards',
            subtopics: ['5-stage RISC pipeline', 'Data forwarding & stalls', 'Branch prediction'],
          },
        ],
      },
      {
        title: 'Unit III: Memory Hierarchy & I/O',
        topics: [
          {
            title: 'Cache Mapping & Average Memory Access Time',
            subtopics: ['Direct vs Set-Associative mapping', 'Write-through vs Write-back', 'AMAT calculation'],
          },
        ],
      },
    ],
  },
  {
    id: 'rec-dm-ma201',
    subjectName: 'Discrete Mathematics',
    courseCode: 'MA201',
    universityBranch: 'B.Tech All Branches · Semester III',
    searchCount: 895,
    summary:
      'Propositional & Predicate Logic, Sets & Relations, Pigeonhole Principle, Generating Functions, Graph Coloring & Algebraic Groups.',
    rawSyllabusText: `MA201: DISCRETE MATHEMATICS
B.Tech Engineering (Semester III)

UNIT I: Mathematical Logic & Relations
1. Propositional Logic & Inference Rules
   - Truth tables, tautologies, CNF/DNF, Modus Ponens
2. Relations, Posets & Hasse Diagrams
   - Equivalence relations, partial orders, lattices

UNIT II: Combinatorics & Recurrence Relations
1. Permutations, Combinations & Pigeonhole Principle
   - Inclusion-exclusion principle
2. Solving Linear Recurrence Relations
   - Characteristic roots, generating functions

UNIT III: Graph Theory & Algebraic Structures
1. Planar Graphs, Euler & Hamilton Paths
   - Graph coloring, chromatic number, isomorphism
2. Groups, Subgroups & Lagrange's Theorem
   - Cyclic groups, cosets, rings basics`,
    units: [
      {
        title: 'Unit I: Mathematical Logic & Relations',
        topics: [
          {
            title: 'Propositional Logic & Normal Forms',
            subtopics: ['Logical equivalences', 'PDNF and PCNF', 'Rules of inference'],
          },
          {
            title: 'Equivalence Relations & Hasse Diagrams',
            subtopics: ['Reflexive, symmetric, transitive', 'POSETs & maximal/minimal elements'],
          },
        ],
      },
      {
        title: 'Unit II: Combinatorics & Recurrence Relations',
        topics: [
          {
            title: 'Pigeonhole & Inclusion-Exclusion Principles',
            subtopics: ['Derangements', 'Counting onto functions'],
          },
          {
            title: 'Linear Recurrence Relations',
            subtopics: ['Homogeneous & non-homogeneous recurrences', 'Generating functions'],
          },
        ],
      },
      {
        title: 'Unit III: Graph Theory & Algebraic Structures',
        topics: [
          {
            title: 'Eulerian, Hamiltonian & Planar Graphs',
            subtopics: ["Euler's formula V - E + F = 2", 'Chromatic number & 4-color theorem'],
          },
        ],
      },
    ],
  },
];

export function getSearchBoostMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SEARCH_COUNT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function incrementRecommendedSearchCount(id: string): void {
  const map = getSearchBoostMap();
  map[id] = (map[id] ?? 0) + 1;
  localStorage.setItem(SEARCH_COUNT_STORAGE_KEY, JSON.stringify(map));
}

export function getMostSearchedSyllabi(savedCourses: CourseSyllabus[] = []): RecommendedSyllabusItem[] {
  const boosts = getSearchBoostMap();
  const baseList = MOST_SEARCHED_SYLLABI.map((item) => ({
    ...item,
    searchCount: item.searchCount + (boosts[item.id] ?? 0),
  }));

  // Also surface student-added custom syllabi as popular additions if not already in baseList
  const baseNames = new Set(baseList.map((b) => b.subjectName.toLowerCase()));
  const customAdditions: RecommendedSyllabusItem[] = savedCourses
    .filter((c) => !c.isDemo && !baseNames.has(c.subjectName.toLowerCase()))
    .slice(0, 3)
    .map((c) => ({
      id: `student-${c.id}`,
      subjectName: c.subjectName,
      courseCode: 'SAVED',
      universityBranch: c.universityBranch || 'Student Added Module',
      searchCount: 120 + (boosts[`student-${c.id}`] ?? 0),
      summary: `${c.units.length} units · ${c.units.reduce((s, u) => s + u.topics.length, 0)} topics · Added to your study workspace.`,
      rawSyllabusText: c.rawSyllabusText,
      units: c.units.map((u) => ({
        title: u.title,
        topics: u.topics.map((t) => ({ title: t.title, subtopics: t.subtopics })),
      })),
    }));

  return [...baseList, ...customAdditions].sort((a, b) => b.searchCount - a.searchCount);
}

export function createRecommendedCourse(
  recommendedId?: string,
  ownerAccountId?: string
): CourseSyllabus {
  const item =
    MOST_SEARCHED_SYLLABI.find((r) => r.id === recommendedId) ?? MOST_SEARCHED_SYLLABI[0];
  incrementRecommendedSearchCount(item.id);
  const now = Date.now();
  const courseId = ownerAccountId ? `rec-course-${item.id}::${ownerAccountId}` : `rec-course-${item.id}`;

  return {
    id: courseId,
    ownerAccountId,
    subjectName: `${item.subjectName} (${item.courseCode})`,
    universityBranch: item.universityBranch,
    videoLanguage: 'English',
    explanationLanguage: 'English',
    rawSyllabusText: item.rawSyllabusText,
    isDemo: true,
    createdAt: now,
    updatedAt: now,
    units: item.units.map((u, uIdx) => ({
      id: `${courseId}-u${uIdx + 1}`,
      title: u.title,
      topics: u.topics.map((t, tIdx) => ({
        id: `${courseId}-u${uIdx + 1}-t${tIdx + 1}`,
        title: t.title,
        subtopics: t.subtopics,
        completed: false,
      })),
    })),
  };
}

const PRE_AUTHORED_DEMO_NOTES: Record<string, string> = {
  'OSI Reference Model & TCP/IP Protocol Suite': `## 1. Simple Introduction

Think of sending a letter to another city: you write the message, put it in an envelope, write the address, drop it in a mailbox, and a postal truck drives it across highways. Computer networks work the same way through **layered encapsulation**. The **OSI Model** splits networking into **7 clean layers** so hardware engineers and app developers can upgrade their pieces independently without breaking the internet.

---

## 2. Detailed Concept Explanation

### OSI 7 Layers (Top to Bottom)
1. **Application (Layer 7):** Protocols used directly by apps (HTTP, DNS, SMTP).
2. **Presentation (Layer 6):** Encryption (TLS), compression, and character encoding.
3. **Session (Layer 5):** Dialog control and session synchronization.
4. **Transport (Layer 4):** End-to-end delivery, ports, reliability (TCP / UDP).
5. **Network (Layer 3):** Logical IP addressing and packet routing across routers.
6. **Data Link (Layer 2):** Framing, MAC addressing, and error detection (Ethernet / Wi-Fi).
7. **Physical (Layer 1):** Raw bits transmitted as electrical voltages, light pulses, or radio waves.

### Encapsulation Data Units (PDUs)
- Transport Layer $\\to$ **Segment** (TCP) / **Datagram** (UDP)
- Network Layer $\\to$ **Packet**
- Data Link Layer $\\to$ **Frame**
- Physical Layer $\\to$ **Bits**

---

## 3. Key Formulas & Definitions

> **Core Networking Metrics**
> - **Transmission Delay:** $T_{\\text{trans}} = \\frac{L}{R}$ (packet length $L$ bits / link bandwidth $R$ bps)
> - **Propagation Delay:** $T_{\\text{prop}} = \\frac{d}{s}$ (distance $d$ / signal speed $s$)
> - **Total Nodal Delay:** $D_{\\text{total}} = D_{\\text{proc}} + D_{\\text{queue}} + T_{\\text{trans}} + T_{\\text{prop}}$

---

## 4. Visual Diagram

\`\`\`mermaid
flowchart TD
    App["7. Application Data"] --> Trans["4. Transport Segment (TCP/UDP Header)"]
    Trans --> Net["3. Network Packet (IP Header)"]
    Net --> Link["2. Data Link Frame (MAC Header + CRC Trailer)"]
    Link --> Phys["1. Physical Bits on Wire or Wireless"]
\`\`\`

---

## 5. Solved Problem (Step-by-Step)

### Problem: Compute Transmission + Propagation Delay
A $1500\\text{-byte}$ packet is sent over a $10\\text{ Mbps}$ link of length $2000\\text{ km}$ where signal propagation speed is $2 \\times 10^8\\text{ m/s}$.

**Step 1 — Convert Packet Size to Bits:**  
$L = 1500 \\times 8 = 12,000\\text{ bits}$.

**Step 2 — Transmission Delay:**  
$T_{\\text{trans}} = \\frac{12,000}{10 \\times 10^6} = 1.2 \\times 10^{-3}\\text{ s} = \\mathbf{1.2\\text{ ms}}$.

**Step 3 — Propagation Delay:**  
$T_{\\text{prop}} = \\frac{2000 \\times 10^3}{2 \\times 10^8} = 0.01\\text{ s} = \\mathbf{10\\text{ ms}}$.

**Answer:** Total one-way delay $= 1.2 + 10 = \\mathbf{11.2\\text{ ms}}$.

---

## 6. Tricks, Shortcuts & Memory Tips

- **OSI Mnemonic (Layer 7 down to 1):** *"All People Seem To Need Data Processing"* (Application, Presentation, Session, Transport, Network, Data Link, Physical).
- Remember **Layer 2 = MAC (local hop)** vs **Layer 3 = IP (end-to-end across networks)**.

---

## 7. Common Mistakes Students Make

- Confusing **Transmission Delay** ($L/R$, depends on bandwidth) with **Propagation Delay** ($d/s$, depends on distance).
- Mixing up **Packets** (Layer 3) and **Frames** (Layer 2) in exam diagrams.

---

## 8. Important Exam Questions

- **2-Mark:** Define encapsulation and name the PDU at Layers 2, 3, and 4.
- **5-Mark:** Compare the 7-layer OSI model with the 4-layer TCP/IP suite.
- **10-Mark:** Explain every OSI layer's responsibility, protocols, hardware devices (hub, switch, router), and trace packet encapsulation from sender to receiver.

---

## 9. Quick Revision Summary

- OSI separates networking into 7 modular layers; TCP/IP merges Session & Presentation into Application.
- Headers are added going down at the sender (encapsulation) and stripped going up at the receiver (decapsulation).
- Switches operate at Layer 2 (MAC); Routers operate at Layer 3 (IP).
- Always convert bytes to bits ($\\times 8$) before dividing by bps bandwidth.`,
  'Time & Space Complexity (Big-O, Omega, Theta)': `## 1. Simple Introduction

Imagine you are searching for a friend's name in a phonebook with 1,000 pages. Flipping page by page from page 1 is **Linear Time** $O(n)$, while opening the middle and cutting the problem in half each time is **Logarithmic Time** $O(\\log n)$. **Asymptotic Analysis** gives us a machine-independent way to measure how an algorithm's runtime and memory scale as input size $n$ grows huge.

---

## 2. Detailed Concept Explanation

### Why Machine-Independent Analysis?
Measuring runtime in seconds fails because a supercomputer runs faster than a laptop. Instead, we count **elementary operations** as a function $T(n)$ of input size $n$, keeping only the **dominant growth term** and dropping constant factors.

### The Three Asymptotic Notations
1. **Big-O ($O$) — Upper Bound (Worst Case Guarantee):** $f(n) = O(g(n))$ means $f(n)$ grows *no faster* than $c \\cdot g(n)$ for all $n \\ge n_0$.
2. **Big-Omega ($\\Omega$) — Lower Bound (Best Case Floor):** $f(n) = \\Omega(g(n))$ means $f(n)$ grows *at least* as fast as $c \\cdot g(n)$ for $n \\ge n_0$.
3. **Big-Theta ($\\Theta$) — Tight Bound (Exact Order):** $f(n) = \\Theta(g(n))$ when $f(n)$ is bounded both above and below by $g(n)$.

### Growth Rate Hierarchy (Fastest to Slowest)
$$O(1) < O(\\log n) < O(n) < O(n \\log n) < O(n^2) < O(2^n) < O(n!)$$

---

## 3. Key Formulas & Definitions

> **Formal Definitions**
> - **Big-O:** $\\exists\\, c > 0, n_0 \\ge 1$ such that $0 \\le f(n) \\le c \\cdot g(n) \\; \\forall\\, n \\ge n_0$
> - **Master Theorem** for $T(n) = aT(n/b) + f(n)$ where $a \\ge 1, b > 1$:
>   - Compare $f(n)$ with $n^{\\log_b a}$:
>   - **Case 1:** If $f(n) = O(n^{\\log_b a - \\epsilon})$, then $T(n) = \\Theta(n^{\\log_b a})$
>   - **Case 2:** If $f(n) = \\Theta(n^{\\log_b a} \\log^k n)$, then $T(n) = \\Theta(n^{\\log_b a} \\log^{k+1} n)$
>   - **Case 3:** If $f(n) = \\Omega(n^{\\log_b a + \\epsilon})$ and regularity holds, $T(n) = \\Theta(f(n))$

---

## 4. Visual Diagram

\`\`\`mermaid
flowchart LR
    A["Input Size n"] --> B{"Algorithm Structure"}
    B -->|"Single loop / direct access"| C["O(1) or O(n)"]
    B -->|"Halving each step"| D["O(log n)"]
    B -->|"Divide & Merge"| E["O(n log n)"]
    B -->|"Nested loops n x n"| F["O(n^2)"]
\`\`\`

---

## 5. Solved Problems (Step-by-Step)

### Problem 1: Loop Complexity Analysis
Find the time complexity of:
\`\`\`c
for (int i = 1; i <= n; i++) {
    for (int j = 1; j <= n; j = j * 2) {
        printf("*");
    }
}
\`\`\`
**Step 1:** Outer loop runs $n$ times ($i = 1, 2, \\dots, n$).  
**Step 2:** For each $i$, inner loop multiplies $j$ by $2$: $j = 1, 2, 4, \\dots, 2^k \\le n$.  
**Step 3:** Solving $2^k \\le n \\implies k \\le \\log_2 n$. So inner loop runs $\\lfloor \\log_2 n \\rfloor + 1$ times.  
**Answer:** Total operations $= n(\\log_2 n + 1) = \\mathbf{\\Theta(n \\log n)}$.

### Problem 2: Master Theorem Application
Solve $T(n) = 2T(n/2) + n$.  
**Step 1:** Here $a = 2, b = 2, f(n) = n$.  
**Step 2:** Compute $n^{\\log_b a} = n^{\\log_2 2} = n^1 = n$.  
**Step 3:** Since $f(n) = \\Theta(n^{\\log_b a} \\log^0 n)$, Case 2 applies with $k = 0$.  
**Answer:** $T(n) = \\mathbf{\\Theta(n \\log n)}$.

---

## 6. Tricks, Shortcuts & Memory Tips

- **Halving/Doubling loop variable** (\`i *= 2\` or \`i /= 2\`) almost always gives $\\log n$.
- **Nested independent loops**: Multiply their iteration counts.
- **Sequential code blocks**: Add their complexities and keep only the dominant (largest) term.
- **Space Complexity Trap**: Recursive algorithms use call-stack memory proportional to maximum recursion depth (e.g., Binary Search recursive takes $O(\\log n)$ space vs $O(1)$ iterative).

---

## 7. Common Mistakes Students Make

- Confusing **Best Case** with **Big-Omega ($\\Omega$)** — Big-O, $\\Omega$, and $\\Theta$ are mathematical bounds on *any* function (even worst-case runtime can have a $\\Theta$ bound!).
- Forgetting that \`O(n + m)\` has **two independent variables** and cannot be simplified to \`O(n)\` unless $m \\le n$.
- Misapplying Master Theorem when $f(n)$ is not polynomially larger/smaller than $n^{\\log_b a}$ (e.g., $T(n) = 2T(n/2) + n/\\log n$).

---

## 8. Important Exam Questions

- **2-Mark Questions:**
  1. Define Big-O and Big-Theta notation mathematically.
  2. Arrange $n^2, 2^n, n\\log n, \\log n, n!$ in increasing order of growth rate.
- **5-Mark Questions:**
  1. Explain best, average, and worst-case time complexity using Linear Search as an example.
  2. Solve $T(n) = 4T(n/2) + n^2$ and $T(n) = 8T(n/2) + n^2$ using the Master Theorem.
- **10-Mark Questions:**
  1. State and explain all three asymptotic notations with graphical illustrations and formal proofs. Derive the time complexity of Merge Sort using a recurrence tree.

---

## 9. Quick Revision Summary

- Asymptotic analysis ignores hardware speed and constant factors to study growth as $n \\to \\infty$.
- $O(g(n))$ is upper bound, $\\Omega(g(n))$ is lower bound, $\\Theta(g(n))$ is tight bound.
- Always drop lower-order terms and leading constants: $5n^2 + 30n + 100 = \\Theta(n^2)$.
- Master Theorem solves divide-and-conquer recurrences $T(n) = aT(n/b) + f(n)$ in three cases.
- Always include auxiliary call-stack frames when computing space complexity of recursive functions.`,

  'AVL Trees & Rotations': `## 1. Simple Introduction

A regular Binary Search Tree (BST) works fast ($O(\\log n)$) when balanced, but if you insert sorted numbers \`10, 20, 30, 40\`, it collapses into a skewed chain taking $O(n)$ time! An **AVL Tree** (named after Adelson-Velsky and Landis) automatically fixes skew right after every insertion or deletion using quick **rotations**, keeping search guaranteed at $O(\\log n)$.

---

## 2. Detailed Concept Explanation

### Balance Factor (BF)
For every node $x$ in an AVL tree:
$$\\text{BF}(x) = \\text{height}(\\text{left}(x)) - \\text{height}(\\text{right}(x))$$
An AVL tree is valid **if and only if** every node satisfies:
$$\\text{BF}(x) \\in \\{-1, 0, +1\\}$$

### The Four Imbalance Cases & Rotations
When an insertion makes $|\\text{BF}| = 2$ at the lowest unbalanced ancestor $z$:
1. **LL Case** (inserted into Left subtree of Left child): Perform **Single Right Rotation** on $z$.
2. **RR Case** (inserted into Right subtree of Right child): Perform **Single Left Rotation** on $z$.
3. **LR Case** (inserted into Right subtree of Left child): **Left Rotate** child, then **Right Rotate** $z$.
4. **RL Case** (inserted into Left subtree of Right child): **Right Rotate** child, then **Left Rotate** $z$.

---

## 3. Key Formulas & Definitions

> **AVL Guarantees**
> - Minimum nodes for height $h$: $N(h) = N(h-1) + N(h-2) + 1$ (Fibonacci-like, $N(0)=1, N(1)=2$)
> - Maximum height for $n$ nodes: $h < 1.44 \\log_2(n + 2) - 0.328 = O(\\log n)$
> - Search, Insert, Delete worst-case time: **$O(\\log n)$**

---

## 4. Visual Diagram

\`\`\`mermaid
flowchart TD
    Z["Node Z (BF = +2)"] --> Y["Left Child Y (BF = +1)"]
    Z --> T4["T4"]
    Y --> X["New Node X"]
    Y --> T3["T3"]
    R["After Right Rotation: Node Y is Root"] --> X
    R --> Z2["Node Z"]
    Z2 --> T3
    Z2 --> T4
\`\`\`

---

## 5. Solved Problems (Step-by-Step)

### Problem: Construct an AVL Tree by inserting \`30, 20, 10, 25, 40, 50\`
1. Insert \`30\` $\\to$ Root is 30 (BF=0).
2. Insert \`20\` $\\to$ 20 is left child of 30 (BF(30)=+1).
3. Insert \`10\` $\\to$ 10 is left child of 20. Now BF(30) = $+2$ (LL imbalance!).  
   **Fix:** Single Right Rotation at 30 $\\to$ **20** becomes root, with left \`10\` and right \`30\`.
4. Insert \`25\` $\\to$ Goes to left of 30. All BFs in $\\{-1, 0, +1\\}$.
5. Insert \`40\`, then \`50\` $\\to$ Right-Right chain at 30 (BF(30) = $-2$, RR imbalance!).  
   **Fix:** Single Left Rotation at 30 $\\to$ **40** replaces 30, with left \`30\` (left child 25) and right \`50\`.

---

## 6. Tricks, Shortcuts & Memory Tips

- **Identify the case using only 2 steps** from the unbalanced node $z$ toward the newly inserted node:
  - Left $\\to$ Left = **LL** $\\to$ Right rotate
  - Right $\\to$ Right = **RR** $\\to$ Left rotate
  - Left $\\to$ Right = **LR** $\\to$ Left-then-Right rotate
  - Right $\\to$ Left = **RL** $\\to$ Right-then-Left rotate
- Remember: **Insertion requires at most 1 rotation** (single or double), whereas **Deletion may trigger $O(\\log n)$ rotations** up to the root!

---

## 7. Common Mistakes Students Make

- Rotating at the **root** of the entire tree instead of the **nearest unbalanced ancestor** ($|\\text{BF}| = 2$) to the inserted node.
- Forgetting to re-attach the middle subtree ($T_2$ or $T_3$) during rotations, which breaks BST ordering.
- Stopping after one rotation during **AVL deletion** when higher ancestors still have $|\\text{BF}| = 2$.

---

## 8. Important Exam Questions

- **2-Mark Questions:**
  1. Define Balance Factor of a node in an AVL tree.
  2. What is the maximum height of an AVL tree with 7 nodes?
- **5-Mark Questions:**
  1. Explain LR and RL double rotations with neat diagrams.
- **10-Mark Questions:**
  1. Insert the keys \`14, 17, 11, 7, 53, 4, 13, 12, 8\` into an initially empty AVL tree, showing the balance factor at each step and all rotations performed.

---

## 9. Quick Revision Summary

- AVL trees are height-balanced BSTs where every node's $\\text{BF} \\in \\{-1, 0, +1\\}$.
- Height is strictly $O(\\log n)$, preventing worst-case skewed BST performance.
- LL and RR use single rotations; LR and RL use double rotations.
- After every rotation, the in-order traversal (sorted key order) must remain unchanged.
- Insertion fixes balance in $O(1)$ rotations; deletion may propagate up to $O(\\log n)$ rotations.`,

  'CPU Scheduling Algorithms': `## 1. Simple Introduction

Imagine a single-lane coffee shop counter where many students arrive with orders of different sizes. Should the barista serve whoever arrived first (**FCFS**), serve the quickest coffee order first (**SJF**), or give everyone 2 minutes at the counter in rotation (**Round Robin**)? **CPU Scheduling** is how an operating system decides which ready process gets the CPU next so the system feels fast and fair.

---

## 2. Detailed Concept Explanation

### Key Scheduling Metrics
- **Arrival Time (AT):** Time when a process enters the Ready Queue.
- **Burst Time (BT):** Total CPU time required by the process.
- **Completion Time (CT):** Time when execution finishes.
- **Turnaround Time (TAT):** $\\text{CT} - \\text{AT}$
- **Waiting Time (WT):** $\\text{TAT} - \\text{BT}$

### Major Algorithms
1. **FCFS (Non-preemptive):** Simple queue, suffers from **Convoy Effect** (short jobs stuck behind one long CPU-bound job).
2. **SJF / SRTF:** Shortest Job First (non-preemptive) and Shortest Remaining Time First (preemptive). Provably minimizes average waiting time, but can cause **starvation** of long processes.
3. **Round Robin (RR):** Preemptive with fixed **Time Quantum ($q$)**. Ideal for time-sharing interactive systems.

---

## 3. Key Formulas & Definitions

> **Core Scheduling Equations**
> - $\\text{Turnaround Time (TAT)} = \\text{Completion Time (CT)} - \\text{Arrival Time (AT)}$
> - $\\text{Waiting Time (WT)} = \\text{Turnaround Time (TAT)} - \\text{Burst Time (BT)}$
> - $\\text{Response Time (RT)} = \\text{First CPU Start Time} - \\text{AT}$
> - $\\text{CPU Utilization} = \\frac{\\text{Busy Time}}{\\text{Total Time}} \\times 100\\%$

---

## 4. Visual Diagram

\`\`\`mermaid
flowchart LR
    Ready["Ready Queue"] -->|"Scheduler Selects"| CPU["CPU Running"]
    CPU -->|"Time Quantum Expired (RR)"| Ready
    CPU -->|"I/O Request"| Wait["Waiting Queue"]
    Wait -->|"I/O Complete"| Ready
    CPU -->|"Exit"| Term["Terminated"]
\`\`\`

---

## 5. Solved Problems (Step-by-Step)

### Problem: Round Robin ($q = 2$)
| Process | AT | BT |
|---|---|---|
| P1 | 0 | 5 |
| P2 | 1 | 3 |
| P3 | 2 | 1 |

**Step 1 — Gantt Chart:**
- \`0–2\`: P1 runs (remaining 3). P2 & P3 arrive at $t=1,2$. Queue: \`[P2, P3, P1]\`
- \`2–4\`: P2 runs (remaining 1). Queue: \`[P3, P1, P2]\`
- \`4–5\`: P3 finishes! (CT = 5)
- \`5–7\`: P1 runs (remaining 1). Queue: \`[P2, P1]\`
- \`7–8\`: P2 finishes! (CT = 8)
- \`8–9\`: P1 finishes! (CT = 9)

**Step 2 — Calculate TAT & WT:**
- P1: TAT $= 9 - 0 = 9$, WT $= 9 - 5 = 4$
- P2: TAT $= 8 - 1 = 7$, WT $= 7 - 3 = 4$
- P3: TAT $= 5 - 2 = 3$, WT $= 3 - 1 = 2$
- **Average WT** $= (4 + 4 + 2)/3 = \\mathbf{3.33\\text{ ms}}$.

---

## 6. Tricks, Shortcuts & Memory Tips

- Always draw the **Ready Queue alongside the Gantt Chart** in Round Robin so you never miss newly arriving processes vs preempted ones.
- If $q \\to \\infty$, Round Robin behaves identically to **FCFS**.
- **Aging** solves starvation in Priority Scheduling by gradually increasing priority of waiting processes.

---

## 7. Common Mistakes Students Make

- Putting a newly arrived process *behind* a preempted process that arrived at the exact same tick (standard convention: new arrival enters queue first, or follow exam tie-breaker).
- Confusing **Waiting Time** with **Response Time** in preemptive algorithms.

---

## 8. Important Exam Questions

- **2-Mark:** What is the Convoy Effect? How does Aging prevent starvation?
- **5-Mark:** Compare SJF and SRTF with a numerical Gantt chart example.
- **10-Mark:** Compute average waiting time and turnaround time for FCFS, SJF (preemptive), and Round Robin ($q=3$) for a given 5-process arrival table.

---

## 9. Quick Revision Summary

- FCFS is fair and starvation-free but suffers from Convoy Effect.
- SRTF achieves minimum average waiting time among all scheduling policies.
- Round Robin balances response time using a time quantum $q$ (typically $10\\text{–}100\\text{ ms}$).
- Always verify $\\sum \\text{BT}$ equals total non-idle Gantt chart length.`,
};

export function generateDemoTopicNote(
  subjectName: string,
  unitTitle: string,
  topicTitle: string,
  subtopics: string[],
  explanationLang: ExplanationLanguage,
  referenceBookName?: string
): string {
  if (PRE_AUTHORED_DEMO_NOTES[topicTitle] && explanationLang === 'English') {
    return PRE_AUTHORED_DEMO_NOTES[topicTitle];
  }

  const isTelMix = explanationLang === 'Telugu-English Mix';
  const subList = subtopics.length > 0 ? subtopics : [`Core fundamentals of ${topicTitle}`, `Implementation and analysis`];

  const refLine = referenceBookName
    ? `\n\n> **Reference Book Alignment (${referenceBookName}):** Prioritized definitions and problem structure aligned with the uploaded textbook chapter covering **${topicTitle}**.`
    : '';

  return `## 1. Simple Introduction

${
  isTelMix
    ? `**${topicTitle}** ante ${subjectName} lo chala important concept. Simple ga cheppalante, idi ${unitTitle} lo problems ni clean ga, fast ga solve cheyadaniki oka structured method istundi. Exam lo ee topic nundi direct theory + numerical problems vastayi.`
    : `**${topicTitle}** is a foundational pillar of **${unitTitle}** in **${subjectName}**. Think of it as an organized mental blueprint that helps systems and algorithms solve complex problems reliably without wasting time or memory.`
}${refLine}

---

## 2. Detailed Concept Explanation

${subList
  .map(
    (sub, idx) => `### 2.${idx + 1} ${sub}
- **Core Mechanism:** Understand how **${sub}** operates step by step inside **${topicTitle}**.
- **Why It Matters:** Enables predictable performance, clean modular design, and direct application to real engineering workloads.
- **Key Characteristic:** Maintains clear invariants across edge cases (empty state, boundary inputs, and peak load).`
  )
  .join('\n\n')}

---

## 3. Key Formulas & Definitions

> **Essential Takeaways for ${topicTitle}**
> - **Formal Definition:** ${topicTitle} models the relationship between system state, constraints, and optimal execution steps in ${subjectName}.
> - **Primary Trade-off:** Balances time efficiency ($T(n)$) against auxiliary memory overhead ($S(n)$).
> - **Invariant Condition:** Every valid transition preserves structural consistency before and after operations.

---

## 4. Visual Diagram

\`\`\`mermaid
flowchart LR
    Input["Problem Input"] --> Init["Initialize ${topicTitle.split(' ')[0]} State"]
    Init --> Core["Apply Core Rule / Transition"]
    Core --> Check{"Invariant Valid?"}
    Check -->|"Yes"| Output["Verified Result"]
    Check -->|"No"| Adjust["Rebalance / Handle Edge Case"]
    Adjust --> Core
\`\`\`

---

## 5. Solved Problem (Step-by-Step)

### Worked Example: Applying ${topicTitle}
**Problem Statement:** Given a standard university exam scenario on **${topicTitle}**, trace the execution and verify boundary conditions.

**Step 1 — Identify Inputs & Constraints:**  
Write down initial state variables and boundary limits clearly before starting operations.

**Step 2 — Apply Core Procedure:**  
Execute the primary steps of **${subList[0]}** systematically, recording intermediate state transitions.

**Step 3 — Verify Result & Complexity:**  
Confirm the output satisfies the required invariant and state both time and space complexity explicitly.

---

## 6. Tricks, Shortcuts & Memory Tips

- ${isTelMix ? `Exam lo diagram neat ga draw chesi, 3-step summary box rasthe full marks easy ga vastayi.` : `Always sketch a quick dry-run diagram first — examiners award step marks immediately for clear state traces.`}
- Connect **${topicTitle}** back to the previous topic in **${unitTitle}** to remember *why* this technique was invented.
- Memorize the boundary/edge-case rule separately so you never lose marks on tricky 2-mark MCQs.

---

## 7. Common Mistakes Students Make

- Skipping initialization or base-case checks when tracing **${topicTitle}** on paper.
- Mixing up worst-case vs average-case assumptions in exam numericals.
- Writing only code or only theory — university rubrics expect **definition + diagram + worked trace**.

---

## 8. Important Exam Questions

- **2-Mark Questions:**
  1. Define **${topicTitle}** and state two practical applications.
  2. List the key difference between **${subList[0]}** and standard naive approaches.
- **5-Mark Questions:**
  1. Explain the working principle of **${topicTitle}** with a clean block diagram.
  2. Discuss advantages, limitations, and time/space trade-offs.
- **10-Mark Questions:**
  1. Derive and trace **${topicTitle}** end-to-end with a complete numerical example, covering all edge cases and complexity analysis.

---

## 9. Quick Revision Summary

- **${topicTitle}** is a high-weightage topic in **${unitTitle}**.
- Focus on mastering: ${subList.join(', ')}.
- Always pair theoretical definitions with a neat diagram or Mermaid flow.
- Trace small examples by hand to build confidence before exams.
- Review 2-mark definitions and 10-mark trace problems together for complete exam readiness.`;
}

function makeThumbnailDataUri(title: string, accent: string, label: string): string {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').slice(0, 44);
  const safeLabel = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="${accent}"/>
      </linearGradient>
    </defs>
    <rect width="640" height="360" fill="url(#g)"/>
    <circle cx="560" cy="70" r="95" fill="rgba(255,255,255,0.06)"/>
    <circle cx="90" cy="310" r="110" fill="rgba(255,255,255,0.05)"/>
    <rect x="36" y="36" width="140" height="28" rx="6" fill="rgba(255,255,255,0.14)"/>
    <text x="50" y="55" fill="#e2e8f0" font-family="sans-serif" font-size="13" font-weight="600">${safeLabel}</text>
    <text x="36" y="205" fill="#ffffff" font-family="sans-serif" font-size="26" font-weight="700">${safeTitle}</text>
    <text x="36" y="242" fill="#cbd5e1" font-family="sans-serif" font-size="16">Curated University Lecture Guide</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function hashString32(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const DEMO_CREATORS_BY_LANG: Record<VideoLanguage, string[]> = {
  English: [
    'Abdul Bari',
    'Neso Academy',
    'MIT OpenCourseWare',
    "Jenny's Lectures",
    'Gate Smashers',
    'CS Dojo',
    'WilliamFiset',
    'Back To Back SWE',
  ],
  Telugu: [
    'Telugu Web Guru',
    'Vamsi Bhavani',
    'Python Life Telugu',
    'Code With Swaroop',
    'Kotha Abhishek',
    'BTech Smart Class',
    'Sundeep Saradhi Kanthety',
    'TechTalk Telugu',
  ],
  Hindi: [
    'Gate Smashers',
    'CodeWithHarry',
    "Jenny's Lectures Hindi",
    'Apna College',
    'Knowledge Gate',
    'Love Babbar',
    'Take U Forward',
    'Unacademy CS',
  ],
  Tamil: [
    'Error Makes Clever',
    'Tamil Hacks',
    'Code io Tamil',
    'Logic First Tamil',
    'Gokul Tech',
    'Santhosh Kumar',
    'Tech Boss Tamil',
    'CS in Tamil',
  ],
  Kannada: [
    'Engineering in Kannada',
    'Code With Sagar',
    'Kannada Tech Academy',
    'Vikas Tutorials',
    'VTU CS Hub',
    'Simplilearn Kannada',
    'Namma Coding',
    'Bangalore Tech Ed',
  ],
  Malayalam: [
    'Brototype Malayalam',
    'CS Malayalam',
    'KTU Tech Hub',
    'Code Malayalam',
    'Techy Scholar',
    'EduPort Engineering',
    'Kochi CS Academy',
    'Kerala Tech Notes',
  ],
};

export function generateDemoVideosForTopic(
  topicTitle: string,
  subjectName: string,
  language: VideoLanguage,
  subtopics: string[] = [],
  excludeVideoIds: Set<string> = new Set(),
  topicKeySeed = ''
): YouTubeVideo[] {
  const shortTopic = topicTitle.split('(')[0].trim();
  const cleanSubtopics = subtopics.map((s) => s.trim()).filter(Boolean);
  const subA = cleanSubtopics[0] ?? `${shortTopic} fundamentals`;
  const subB = cleanSubtopics[1] ?? `${shortTopic} trace & algorithm`;
  const subC = cleanSubtopics[2] ?? `${shortTopic} exam problems`;

  const seedHash = hashString32(
    `${topicKeySeed}::${topicTitle}::${cleanSubtopics.join('|')}::${language}`
  );
  const queryBase = `${shortTopic} ${subA} ${subjectName} in ${language}`;

  const pool = DEMO_CREATORS_BY_LANG[language] ?? DEMO_CREATORS_BY_LANG.English;
  const shift = seedHash % pool.length;
  const channels = pool.map((_, idx) => pool[(idx + shift) % pool.length]).slice(0, 6);

  const accents = ['#312e81', '#0f766e', '#4338ca', '#1e3a8a', '#115e59', '#3730a3'];
  const durations = [
    { label: '14:28', sec: 868 },
    { label: '22:15', sec: 1335 },
    { label: '11:40', sec: 700 },
    { label: '28:04', sec: 1684 },
    { label: '17:52', sec: 1072 },
    { label: '34:10', sec: 2050 },
  ];
  const views = ['412K views', '189K views', '620K views', '94K views', '275K views', '151K views'];

  const specs = [
    {
      title: `${shortTopic}: ${subA} Explained (${language})`,
      matchedKeyword: subA,
      focusAngle: 'Core Intuition',
      score: 98,
    },
    {
      title: `${shortTopic} — Solved Numericals & ${subB}`,
      matchedKeyword: subB,
      focusAngle: 'Worked Examples',
      score: 95,
    },
    {
      title: `Step-by-Step Visual Trace of ${subA} in ${shortTopic}`,
      matchedKeyword: subA,
      focusAngle: 'Visual Trace',
      score: 92,
    },
    {
      title: `${shortTopic}: Mastering ${subC} for University Exams`,
      matchedKeyword: subC,
      focusAngle: 'Exam Revision',
      score: 89,
    },
    {
      title: `${shortTopic} Edge Cases, Complexity & ${subB}`,
      matchedKeyword: subB,
      focusAngle: 'Edge Cases',
      score: 86,
    },
    {
      title: `Deep Dive: ${subA} & ${subC} in ${shortTopic}`,
      matchedKeyword: shortTopic,
      focusAngle: 'Deep Dive',
      score: 84,
    },
  ];

  const langCode = language.slice(0, 2).toLowerCase();
  const topicSlug = seedHash.toString(36);

  return channels
    .map((channel, idx) => {
      const spec = specs[idx];
      const dur = durations[(idx + (seedHash % 3)) % durations.length];
      let id = `demo_${topicSlug}_${langCode}_${idx}`;
      if (excludeVideoIds.has(id)) {
        id = `demo_${topicSlug}_${langCode}_${idx}_v2`;
      }
      return {
        id,
        title: spec.title,
        channelTitle: channel,
        thumbnailUrl: makeThumbnailDataUri(
          `${shortTopic}`,
          accents[(idx + seedHash) % accents.length],
          `${language} · ${dur.label}`
        ),
        duration: dur.label,
        durationSeconds: dur.sec,
        viewCount: views[(idx + seedHash) % views.length],
        publishedAt: '2025',
        language,
        searchQuery: `${queryBase} ${spec.matchedKeyword} ${channel}`,
        matchedKeyword: spec.matchedKeyword,
        focusAngle: spec.focusAngle,
        relevanceScore: spec.score,
        isDemoFallback: true,
      } satisfies YouTubeVideo;
    })
    .filter((v) => !excludeVideoIds.has(v.id));
}

export function generateRelatedDemoVideos(params: {
  topicTitle: string;
  subjectName: string;
  subtopics: string[];
  language: VideoLanguage;
  selectedVideo: YouTubeVideo;
  excludeIds?: Set<string>;
}): YouTubeVideo[] {
  const shortTopic = params.topicTitle.split('(')[0].trim();
  const cleanSubtopics = params.subtopics.map((s) => s.trim()).filter(Boolean);
  const videoWords = params.selectedVideo.title
    .split(/[^a-zA-Z0-9+]+/)
    .filter((w) => w.length > 3 && !shortTopic.toLowerCase().includes(w.toLowerCase()));
  const selectedCue =
    params.selectedVideo.matchedKeyword ||
    videoWords[0] ||
    cleanSubtopics[0] ||
    shortTopic;
  const nextSubtopic =
    cleanSubtopics.find((s) => s.toLowerCase() !== selectedCue.toLowerCase()) ||
    cleanSubtopics[1] ||
    shortTopic;

  const seed = hashString32(
    `${params.selectedVideo.id}::${params.selectedVideo.title}::${params.topicTitle}::${params.language}`
  );
  const pool = DEMO_CREATORS_BY_LANG[params.language] ?? DEMO_CREATORS_BY_LANG.English;
  const altCreators = pool.filter(
    (c) => c.toLowerCase() !== params.selectedVideo.channelTitle.toLowerCase()
  );

  const relatedSpecs = [
    {
      title: `${shortTopic}: ${selectedCue} Worked Practice Problems`,
      channel: params.selectedVideo.channelTitle,
      matchedKeyword: selectedCue,
      focusAngle: `Follow-up · ${params.selectedVideo.channelTitle}`,
      dur: { label: '16:40', sec: 1000 },
      views: '142K views',
      accent: '#0f766e',
    },
    {
      title: `Next Concept in ${shortTopic}: ${nextSubtopic} (${params.language})`,
      channel: altCreators[seed % altCreators.length] ?? pool[0],
      matchedKeyword: nextSubtopic,
      focusAngle: 'Next Subtopic',
      dur: { label: '19:12', sec: 1152 },
      views: '218K views',
      accent: '#312e81',
    },
    {
      title: `${selectedCue} vs Alternative Approaches in ${shortTopic}`,
      channel: altCreators[(seed + 2) % altCreators.length] ?? pool[1],
      matchedKeyword: selectedCue,
      focusAngle: 'Comparison & Trade-offs',
      dur: { label: '13:55', sec: 835 },
      views: '96K views',
      accent: '#4338ca',
    },
    {
      title: `University Exam Q&A on ${shortTopic} (${selectedCue})`,
      channel: altCreators[(seed + 4) % altCreators.length] ?? pool[2],
      matchedKeyword: shortTopic,
      focusAngle: 'Exam Q&A',
      dur: { label: '24:05', sec: 1445 },
      views: '184K views',
      accent: '#115e59',
    },
  ];

  const langCode = params.language.slice(0, 2).toLowerCase();
  const relHash = seed.toString(36);

  return relatedSpecs
    .map((item, idx) => ({
      id: `rel_${relHash}_${langCode}_${idx}`,
      title: item.title,
      channelTitle: item.channel,
      thumbnailUrl: makeThumbnailDataUri(
        `${shortTopic} · ${item.focusAngle}`,
        item.accent,
        `${params.language} · ${item.dur.label}`
      ),
      duration: item.dur.label,
      durationSeconds: item.dur.sec,
      viewCount: item.views,
      publishedAt: '2025',
      language: params.language,
      searchQuery: `${shortTopic} ${item.matchedKeyword} ${item.channel} ${params.language}`,
      matchedKeyword: item.matchedKeyword,
      focusAngle: item.focusAngle,
      relevanceScore: 96 - idx * 3,
      isDemoFallback: true,
    }))
    .filter((v) => v.id !== params.selectedVideo.id && !params.excludeIds?.has(v.id));
}

export function generateDemoQuizForUnit(
  unitTitle: string,
  topics: { title: string; subtopics: string[] }[]
): QuizQuestion[] {
  const topicA = topics[0]?.title ?? unitTitle;
  const topicB = topics[1]?.title ?? topicA;
  const topicC = topics[2]?.title ?? topicB;

  return [
    {
      id: 'dq-1',
      topicTitle: topicA,
      question: `Which statement best describes the primary goal when applying ${topicA}?`,
      options: [
        'Achieving predictable structure, correctness, and optimal asymptotic efficiency',
        'Increasing memory fragmentation regardless of runtime cost',
        'Bypassing boundary condition checks to shorten execution',
        'Replacing deterministic logic with random guesses',
      ],
      correctIndex: 0,
      explanation: `${topicA} focuses on correctness, clear invariants, and bounding time/space complexity reliably.`,
    },
    {
      id: 'dq-2',
      topicTitle: topicA,
      question: `In university exam problems on ${topicA}, what should always be verified alongside the main trace?`,
      options: [
        'Font size of pseudocode',
        'Base cases, boundary conditions, and asymptotic complexity',
        'Compiler vendor version',
        'Hardware clock frequency in GHz',
      ],
      correctIndex: 1,
      explanation: 'Boundary/edge cases and time-space complexity analysis are essential for full marks and bug-free design.',
    },
    {
      id: 'dq-3',
      topicTitle: topicB,
      question: `Why do standard algorithms in ${topicB} carefully maintain structural invariants?`,
      options: [
        'To guarantee correctness and worst-case performance bounds across operations',
        'To avoid writing any modular helper functions',
        'To eliminate the need for input validation',
        'To force every operation into exponential time',
      ],
      correctIndex: 0,
      explanation: `Maintaining invariants in ${topicB} ensures operations remain valid and predictable even on adversarial inputs.`,
    },
    {
      id: 'dq-4',
      topicTitle: topicC,
      question: `When comparing approaches inside ${topicC}, which trade-off is most commonly evaluated?`,
      options: [
        'Keyboard layout vs monitor refresh rate',
        'Time complexity versus auxiliary memory space',
        'Network cable color versus packet header',
        'File extension length versus CPU temperature',
      ],
      correctIndex: 1,
      explanation: 'Computer science design decisions center on balancing time efficiency against memory/space overhead.',
    },
    {
      id: 'dq-5',
      topicTitle: unitTitle,
      question: `What is the best exam strategy when solving a 10-mark question from ${unitTitle}?`,
      options: [
        'Write only a 1-line final answer without steps',
        'Include formal definition, clean diagram, step-by-step trace, and complexity summary',
        'Skip the diagram and repeat the question statement',
        'Use uninitialized variables without explanation',
      ],
      correctIndex: 1,
      explanation: 'Examiners grade 10-mark answers across definition, diagram, worked trace, and complexity.',
    },
  ];
}

const VISUAL_ROTATION: DeepVideoVisualType[] = [
  'concept_map',
  'step_walkthrough',
  'formula_board',
  'comparison_matrix',
  'worked_example',
];

export function generateDemoNotebookVideo(params: {
  course: CourseSyllabus;
  part: SyllabusPart;
  referenceChunks?: ReferenceChunk[];
}): NotebookDeepVideo {
  const { course, part, referenceChunks = [] } = params;
  const isTelMix = course.explanationLanguage === 'Telugu-English Mix';

  const chapters = part.topics.map((topic, idx) => {
    const subs =
      topic.subtopics.length > 0
        ? topic.subtopics
        : [`Core principle of ${topic.title}`, `Worked problem & edge cases`];
    const durationMinutes = Math.max(6, Math.min(9, 5 + subs.length));
    const visualType = VISUAL_ROTATION[idx % VISUAL_ROTATION.length];
    const safeNodeA = topic.title.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 26) || 'Core Topic';
    const safeSubA = (subs[0] || 'Subtopic 1').replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 24);
    const safeSubB = (subs[1] || 'Application').replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 24);
    const refHint = referenceChunks[idx % Math.max(1, referenceChunks.length)];

    const intuition = isTelMix
      ? `${topic.title} ni real-world analogy tho chuste chala easy: idi ${course.subjectName} lo systematic ga problem state ni track chesi reliable output istundi. Short summary kakunda, manam prathi subtopic ni step-by-step deep ga chuddam.`
      : `${topic.title} is a core pillar of ${topic.unitTitle}. Instead of memorizing isolated definitions, think of it as a structured decision engine that preserves invariants while converting inputs into reliable, bounded outputs.`;

    const narrationScript = isTelMix
      ? `Welcome to Chapter ${idx + 1}: ${topic.title}. Ee long-form explainer lo manam short cut kakunda complete depth cover chestunnam. First, intuition ardham chesukundam: ${topic.title} enduku design chesaru ante, real systems lo ${subs.join(', ')} anni clean ga work avvadaniki. Step 1 lo input assumptions and constraints note cheyandi. Step 2 lo ${subs[0]} mechanism trace cheyandi—prathi transition lo invariant maintain avtundi. ${refHint ? `Mee uploaded reference book Page ${refHint.pageNumber} lo kuda ee exact definition highlight chesaru. ` : ''}Step 3 lo concrete worked example chuddam, alage exam lo students ekkada marks lose avtaro check cheddam. Last lo 2-mark, 5-mark, and 10-mark takeaways revise cheddam.`
      : `Welcome to Chapter ${idx + 1} of our deep dive on ${part.title}. Today we are unpacking ${topic.title} in full detail—no rushed summary. Let us begin with intuition: ${topic.title} exists in ${course.subjectName} to solve structural and performance bottlenecks across ${subs.join(', ')}. First, trace the initial setup and constraints carefully. Next, walk through how ${subs[0]} drives each state transition while preserving correctness invariants. ${refHint ? `Notice how your uploaded textbook on Page ${refHint.pageNumber} reinforces this exact relationship. ` : ''}Then, test your understanding on a worked numerical trace so edge cases never surprise you in university exams. Finally, lock in the core trade-offs and exam scoring checklist before moving to the next chapter.`;

    return {
      id: `chap-${part.id}-${idx + 1}`,
      chapterNumber: idx + 1,
      topicId: topic.topicId,
      topicTitle: topic.title,
      title: `${topic.title} — Complete Deep Walkthrough`,
      durationMinutes,
      durationSeconds: durationMinutes * 60,
      visualType,
      visualHeading: `${topic.title}: Architecture & Execution Flow`,
      visualBullets: [
        `Syllabus Unit: ${topic.unitTitle}`,
        ...subs.slice(0, 3).map((s) => `Deep Focus: ${s}`),
        `Exam Scope: Intuition + Trace + Edge Cases`,
      ],
      mermaidDiagram: `flowchart LR
    A["Input & Constraints"] --> B["${safeNodeA}"]
    B --> C["${safeSubA}"]
    C --> D["${safeSubB}"]
    D --> E["Verified Result & Complexity"]`,
      intuition,
      stepWalkthrough: [
        `Identify inputs, boundary conditions, and invariant rules for ${topic.title}.`,
        `Break down ${subs[0]} step by step without skipping intermediate states.`,
        subs[1]
          ? `Connect ${subs[0]} directly into ${subs[1]} and check trade-offs.`
          : `Verify complexity bounds (time vs auxiliary memory) across average and worst cases.`,
        `Dry-run a complete university exam example and label every transition cleanly.`,
      ],
      workedExample: `Given a standard university problem on ${topic.title}, start by listing initial parameters. Apply ${subs[0]} sequentially for each step, verify the structural invariant after every state change, and summarize the final output along with worst-case complexity bounds.${refHint ? ` (Aligned with Ref Book Page ${refHint.pageNumber})` : ''}`,
      examTakeaways: [
        `Write the formal definition + one clean block/Mermaid diagram first for guaranteed step marks.`,
        `Highlight edge cases across ${subs.slice(0, 2).join(' and ')} explicitly.`,
        `Always conclude 10-mark answers with a crisp time/space or advantage-vs-limitation table.`,
      ],
      narrationScript,
    };
  });

  const totalMinutes = chapters.reduce((sum, c) => sum + c.durationMinutes, 0);

  return {
    title: `${course.subjectName} — Deep Video Explainer`,
    subtitle: `${part.label}: ${part.title} · ${chapters.length} Full Chapters (${totalMinutes} min in-depth guide)`,
    totalMinutes,
    chapters,
    generatedAt: Date.now(),
  };
}

export function generateDemoNotebookPdf(params: {
  course: CourseSyllabus;
  part: SyllabusPart;
  referenceChunks?: ReferenceChunk[];
}): NotebookPdfPack {
  const { course, part, referenceChunks = [] } = params;
  const isTelMix = course.explanationLanguage === 'Telugu-English Mix';

  const sections = part.topics.map((topic, idx) => {
    const subs =
      topic.subtopics.length > 0
        ? topic.subtopics
        : [`Core Mechanics of ${topic.title}`, `Design Trade-offs & Analysis`];
    const refHint = referenceChunks[idx % Math.max(1, referenceChunks.length)];

    return {
      id: `pdf-sec-${idx + 1}`,
      heading: `${idx + 1}. ${topic.title}`,
      topicTitle: topic.title,
      coreNotesMarkdown: isTelMix
        ? `**Unit:** ${topic.unitTitle}\n\n${topic.title} (${course.subjectName}) lo mukhyamaina subtopics: **${subs.join(', ')}**.\n\n${subs
            .map(
              (s) =>
                `- **${s}:** Ee concept step-by-step execution rules, system invariants, and real-world trade-offs ni clear ga define chestundi.`
            )
            .join('\n')}`
        : `**Unit:** ${topic.unitTitle}\n\n**${topic.title}** forms an essential component of **${course.subjectName}**, covering **${subs.join(', ')}**.\n\n${subs
            .map(
              (s) =>
                `- **${s}:** Establishes predictable behavior, enforces structural constraints, and optimizes execution across boundary workloads.`
            )
            .join('\n')}`,
      keyFormulasAndTerms: [
        `Core Concept: ${topic.title} invariant & operational definition`,
        ...subs.slice(0, 3).map((s) => `${s} — mechanism & primary trade-off`),
        `Complexity / Performance Metric: Evaluate worst-case vs typical load`,
      ],
      workedExampleMarkdown: `**Exam Trace Problem:** Trace **${topic.title}** step-by-step focusing on **${subs[0]}**.\n\n1. **Setup:** State inputs, constraints, and base case clearly.\n2. **Execution:** Apply transitions sequentially while checking validity.\n3. **Verification:** Confirm final output and write explicit complexity bounds.`,
      examQuestions: [
        `[2M] Define ${topic.title} and list two key properties.`,
        `[5M] Explain ${subs[0]} with a neat architectural/flow diagram.`,
        `[10M] Solve a complete end-to-end trace problem on ${topic.title} covering ${subs.join(', ')}.`,
      ],
      referenceCitation: refHint
        ? `${course.referenceBookName || 'Reference Textbook'} · Page ${refHint.pageNumber}${
            refHint.chapterHint ? ` (${refHint.chapterHint})` : ''
          }`
        : undefined,
    };
  });

  return {
    title: `${course.subjectName} — PDF Study Pack`,
    subtitle: `${part.label}: ${part.title}${
      course.universityBranch ? ` · ${course.universityBranch}` : ''
    }`,
    executiveOverview: `This structured PDF Study Pack covers ${sections.length} verified syllabus topics in exact academic order for ${part.label} (${part.title}). Every section pairs conceptual clarity, key formulas/terms, a step-by-step worked trace, and high-probability 2M/5M/10M exam questions.`,
    sections,
    revisionChecklist: [
      `Review definitions and diagrams for all ${sections.length} topics in ${part.label}.`,
      `Practice at least one full step-by-step trace per topic before exams.`,
      `Double-check boundary conditions and edge cases highlighted in Key Terms.`,
      `Memorize 2-mark differentiations across adjacent topics in ${part.title}.`,
    ],
    generatedAt: Date.now(),
  };
}

export function generateDemoNotebookPpt(params: {
  course: CourseSyllabus;
  part: SyllabusPart;
  referenceChunks?: ReferenceChunk[];
}): NotebookPptDeck {
  const { course, part, referenceChunks = [] } = params;
  const isTelMix = course.explanationLanguage === 'Telugu-English Mix';

  const slides: NotebookPptDeck['slides'] = [
    {
      id: 'slide-1',
      slideNumber: 1,
      partLabel: part.label,
      title: course.subjectName,
      subtitle: `${part.label}: ${part.title}${
        course.universityBranch ? ` · ${course.universityBranch}` : ''
      }`,
      layout: 'title',
      bulletPoints: [
        `${part.topics.length} Verified Syllabus Topics Covered in Exact Order`,
        `NotebookLM Structured Slide Deck & Speaker Notes`,
        course.referenceBookName
          ? `Grounded with Reference Book: ${course.referenceBookName}`
          : `Exam-Focused Intuition, Formulas & Worked Traces`,
      ],
      highlightCallout: `${part.label} Presentation Deck`,
      speakerNotes: `Welcome to this structured presentation covering ${part.label} (${part.title}) of ${course.subjectName}. Every slide maps directly to your verified syllabus sequence.`,
    },
    {
      id: 'slide-2',
      slideNumber: 2,
      partLabel: part.label,
      title: 'Verified Syllabus Roadmap',
      subtitle: `Exact Study Sequence for ${part.label}`,
      layout: 'roadmap',
      bulletPoints: part.topics.slice(0, 6).map((t, i) => `${i + 1}. ${t.title}`),
      highlightCallout:
        part.topics.length > 6
          ? `+ ${part.topics.length - 6} more topics included in sequential slides`
          : `${part.topics.length} core modules in order`,
      speakerNotes: `Use this roadmap slide to orient yourself before diving deep into each topic. Notice how each topic builds directly on the previous invariant.`,
    },
  ];

  part.topics.forEach((topic, idx) => {
    const subs =
      topic.subtopics.length > 0
        ? topic.subtopics
        : [`Core Principle`, `Step-by-Step Mechanism`, `Performance & Edge Cases`];
    const refHint = referenceChunks[idx % Math.max(1, referenceChunks.length)];

    slides.push({
      id: `slide-topic-${idx + 1}`,
      slideNumber: slides.length + 1,
      partLabel: topic.unitTitle,
      title: topic.title,
      subtitle: subs.slice(0, 3).join(' · '),
      layout: idx % 3 === 0 ? 'concept' : idx % 3 === 1 ? 'formula' : 'example',
      bulletPoints: [
        `Core Idea: Why ${topic.title} solves bottlenecks in ${course.subjectName}`,
        ...subs.slice(0, 3).map((s) => `${s}: Execution rule, constraints & behavior`),
        `Exam Tip: Pair formal rule with a clean step-by-step state trace`,
      ],
      highlightCallout: refHint
        ? `Ref Book Page ${refHint.pageNumber} · Key Invariant & Worked Trace`
        : `Key Formula / Rule: Maintain invariant across every step of ${subs[0]}`,
      speakerNotes: isTelMix
        ? `${topic.title} slide explain chesetappudu mundu core idea cheppandi, tarvata ${subs.join(', ')} ni step-by-step trace tho link cheyandi.`
        : `Explain ${topic.title} from first principles first, then walk through ${subs.join(', ')} with a concrete input example and state the worst-case boundary behavior.`,
    });
  });

  slides.push({
    id: `slide-summary`,
    slideNumber: slides.length + 1,
    partLabel: part.label,
    title: `${part.label} — Exam Revision Summary`,
    subtitle: 'High-Yield Checklist & Common Traps to Avoid',
    layout: 'summary',
    bulletPoints: [
      `Master all ${part.topics.length} topics in sequence without skipping base cases`,
      `Sketch block/Mermaid diagrams cleanly before writing derivations`,
      `Verify time/space bounds and edge cases in every numerical trace`,
      `Use Deep Video Explainer & PDF Study Pack for complete retention`,
    ],
    highlightCallout: `100% Verified Syllabus Alignment`,
    speakerNotes: `Wrap up ${part.label} by reviewing definitions, diagrams, and common student pitfalls across every topic covered in this deck.`,
  });

  return {
    title: `${course.subjectName} — ${part.label} Slide Deck`,
    subtitle: `${slides.length} Slides · Mapped Strictly to Verified Syllabus`,
    slides,
    generatedAt: Date.now(),
  };
}


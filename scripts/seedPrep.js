require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const PrepItem = require('../models/PrepItem');

const starterItems = [
  {
    title: 'Google DSA Interview Questions (2026-27)',
    slug: 'google-dsa-interview-questions',
    category: 'company-dsa',
    itemType: 'sheet',
    companyName: 'Google',
    logoUrl: '/images/c4.png',
    summary: 'High-frequency Graphs, DP, Trees, and Binary Search problems asked in Google SDE rounds.',
    order: 1,
    problems: [
      { pid: 'g-1', title: 'Two Sum', topic: 'Hashing', difficulty: 'Easy', link: 'https://leetcode.com/problems/two-sum/', note: 'HashMap O(n)' },
      { pid: 'g-2', title: 'Merge Intervals', topic: 'Intervals', difficulty: 'Medium', link: 'https://leetcode.com/problems/merge-intervals/', note: 'Sort by start time O(n log n)' },
      { pid: 'g-3', title: 'Course Schedule II', topic: 'Graphs / Topo Sort', difficulty: 'Medium', link: 'https://leetcode.com/problems/course-schedule-ii/', note: 'Kahn BFS Topological Sort' },
      { pid: 'g-4', title: 'Longest Increasing Path in a Matrix', topic: 'DP + DFS', difficulty: 'Hard', link: 'https://leetcode.com/problems/longest-increasing-path-in-a-matrix/', note: 'Memoized 4-directional DFS' },
      { pid: 'g-5', title: 'Median of Two Sorted Arrays', topic: 'Binary Search', difficulty: 'Hard', link: 'https://leetcode.com/problems/median-of-two-sorted-arrays/', note: 'Partition smaller array in O(log(min(m,n)))' }
    ]
  },
  {
    title: 'Amazon DSA Interview Questions (2026-27)',
    slug: 'amazon-dsa-interview-questions',
    category: 'company-dsa',
    itemType: 'sheet',
    companyName: 'Amazon',
    logoUrl: '/images/c3.png',
    summary: 'Most asked Amazon SDE-1 & Intern coding problems covering Sliding Window, Trees, Heaps, and Design.',
    order: 2,
    problems: [
      { pid: 'a-1', title: 'LRU Cache', topic: 'Design / Linked List', difficulty: 'Medium', link: 'https://leetcode.com/problems/lru-cache/', note: 'Doubly Linked List + HashMap O(1)' },
      { pid: 'a-2', title: 'Number of Islands', topic: 'Graphs / BFS', difficulty: 'Medium', link: 'https://leetcode.com/problems/number-of-islands/', note: 'Grid DFS/BFS traversal' },
      { pid: 'a-3', title: 'Rotting Oranges', topic: 'Multi-source BFS', difficulty: 'Medium', link: 'https://leetcode.com/problems/rotting-oranges/', note: 'Queue level-by-level time tracking' },
      { pid: 'a-4', title: 'K Closest Points to Origin', topic: 'Heap', difficulty: 'Medium', link: 'https://leetcode.com/problems/k-closest-points-to-origin/', note: 'Max-heap of size K or Quickselect' },
      { pid: 'a-5', title: 'Trapping Rain Water', topic: 'Two Pointers', difficulty: 'Hard', link: 'https://leetcode.com/problems/trapping-rain-water/', note: 'Two pointers O(n) time, O(1) space' }
    ]
  },
  {
    title: 'Microsoft DSA Interview Questions (2026-27)',
    slug: 'microsoft-dsa-interview-questions',
    category: 'company-dsa',
    itemType: 'sheet',
    companyName: 'Microsoft',
    logoUrl: '/images/c5.png',
    summary: 'Curated Microsoft coding interview questions covering Strings, Trees, Backtracking, and Linked Lists.',
    order: 3,
    problems: [
      { pid: 'm-1', title: 'Reverse Words in a String', topic: 'Strings', difficulty: 'Medium', link: 'https://leetcode.com/problems/reverse-words-in-a-string/', note: 'Two-pass in-place reversal' },
      { pid: 'm-2', title: 'Lowest Common Ancestor of a Binary Tree', topic: 'Trees', difficulty: 'Medium', link: 'https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/', note: 'Post-order recursion O(n)' },
      { pid: 'm-3', title: 'Copy List with Random Pointer', topic: 'Linked List', difficulty: 'Medium', link: 'https://leetcode.com/problems/copy-list-with-random-pointer/', note: 'Interleaved cloning O(1) extra space' },
      { pid: 'm-4', title: 'Word Search II', topic: 'Trie + Backtracking', difficulty: 'Hard', link: 'https://leetcode.com/problems/word-search-ii/', note: 'Build Trie + prune visited branches' }
    ]
  },
  {
    title: 'Juspay DSA & Concurrency Sheet (2026-27)',
    slug: 'juspay-dsa-interview-questions',
    category: 'company-dsa',
    itemType: 'sheet',
    companyName: 'Juspay',
    logoUrl: '/images/c6.png',
    summary: 'Graphs, N-ary Trees, Shortest Paths, and Thread-Safe Tree Locking asked in Juspay OA & Hackathon rounds.',
    order: 4,
    problems: [
      { pid: 'j-1', title: 'Find Closest Node to Given Two Nodes', topic: 'Graphs', difficulty: 'Medium', link: 'https://leetcode.com/problems/find-closest-node-to-given-two-nodes/', note: 'Run BFS/DFS from both nodes' },
      { pid: 'j-2', title: 'Longest Cycle in a Graph', topic: 'Functional Graph', difficulty: 'Hard', link: 'https://leetcode.com/problems/longest-cycle-in-a-graph/', note: 'Track entry timestamps per DFS path' },
      { pid: 'j-3', title: 'Operations on Tree (Tree of Space)', topic: 'N-ary Tree', difficulty: 'Medium', link: 'https://leetcode.com/problems/operations-on-tree/', note: 'Lock/Unlock/Upgrade with ancestor & descendant checks' },
      { pid: 'j-4', title: 'Network Delay Time', topic: 'Dijkstra', difficulty: 'Medium', link: 'https://leetcode.com/problems/network-delay-time/', note: 'Min-heap Dijkstra O(E log V)' }
    ]
  },
  {
    title: '20 Essential DSA Patterns Sheet (2026-27)',
    slug: '20-dsa-patterns-sheet',
    category: 'dsa-patterns',
    itemType: 'sheet',
    summary: 'Master Sliding Window, Two Pointers, Monotonic Stack, Binary Search on Answer, Trees, Graphs, and DP.',
    order: 10,
    problems: [
      { pid: 'p-1', title: 'Longest Substring Without Repeating Characters', topic: 'Sliding Window', difficulty: 'Medium', link: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', note: 'Expand right, shrink left with last-seen map' },
      { pid: 'p-2', title: 'Container With Most Water', topic: 'Two Pointers', difficulty: 'Medium', link: 'https://leetcode.com/problems/container-with-most-water/', note: 'Move shorter wall inward' },
      { pid: 'p-3', title: 'Koko Eating Bananas', topic: 'Binary Search on Answer', difficulty: 'Medium', link: 'https://leetcode.com/problems/koko-eating-bananas/', note: 'Monotonic feasibility check' },
      { pid: 'p-4', title: 'Daily Temperatures', topic: 'Monotonic Stack', difficulty: 'Medium', link: 'https://leetcode.com/problems/daily-temperatures/', note: 'Decreasing stack of indices' },
      { pid: 'p-5', title: 'House Robber', topic: '1D Dynamic Programming', difficulty: 'Medium', link: 'https://leetcode.com/problems/house-robber/', note: 'dp[i] = max(dp[i-1], dp[i-2] + nums[i])' }
    ]
  },
  {
    title: 'SQL Interview Sheet (Top Queries)',
    slug: 'sql-interview-sheet',
    category: 'sql',
    itemType: 'sheet',
    summary: 'Most asked SQL interview queries covering Joins, GROUP BY, Window Functions, and Subqueries.',
    order: 20,
    problems: [
      { pid: 'sql-1', title: 'Second Highest Salary', topic: 'Subquery / LIMIT', difficulty: 'Medium', link: 'https://leetcode.com/problems/second-highest-salary/', note: 'DENSE_RANK() or DISTINCT + OFFSET 1' },
      { pid: 'sql-2', title: 'Department Top Three Salaries', topic: 'Window Functions', difficulty: 'Hard', link: 'https://leetcode.com/problems/department-top-three-salaries/', note: 'DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)' },
      { pid: 'sql-3', title: 'Customers Who Never Order', topic: 'LEFT JOIN', difficulty: 'Easy', link: 'https://leetcode.com/problems/customers-who-never-order/', note: 'LEFT JOIN where order.id IS NULL' }
    ]
  },
  {
    title: 'System Design Interview Sheet (HLD & LLD)',
    slug: 'system-design-interview-sheet',
    category: 'system-design',
    itemType: 'guide',
    summary: 'High-Level & Low-Level Design fundamentals: Load Balancing, Caching, Sharding, URL Shortener, and Rate Limiter.',
    order: 30,
    problems: [
      { pid: 'sd-1', title: 'Design a URL Shortener (TinyURL)', topic: 'HLD', difficulty: 'Easy', note: 'Base62 encoding, read-heavy Redis cache, DB partitioning' },
      { pid: 'sd-2', title: 'Design an API Rate Limiter', topic: 'HLD', difficulty: 'Medium', note: 'Token Bucket vs Sliding Window Log with Redis' },
      { pid: 'sd-3', title: 'Design a Parking Lot System', topic: 'LLD', difficulty: 'Easy', note: 'Strategy pattern for pricing, clean class hierarchy' }
    ],
    content: `## Core System Design Building Blocks
- **Load Balancers (L4 vs L7):** Distribute traffic across servers using Round Robin, Least Connections, or Consistent Hashing.
- **Caching Strategies:** Cache-Aside (most common), Write-Through, and Write-Back with Redis/Memcached.
- **Database Scaling:** Read replicas for read-heavy workloads; Horizontal Sharding for write-heavy scale.

## 4-Step Interview Framework
1. Clarify functional & non-functional requirements (DAU, read/write ratio, latency target).
2. Run quick back-of-the-envelope capacity estimates (QPS, storage).
3. Draw the high-level architecture (API Gateway, Services, Cache, DB, Message Queue).
4. Deep-dive into bottlenecks, single points of failure, and data partitioning.`
  },
  {
    title: 'Operating Systems Interview Notes (2026-27)',
    slug: 'operating-systems-interview-notes',
    category: 'os',
    itemType: 'guide',
    summary: 'Processes vs Threads, CPU Scheduling, Deadlocks, Mutex vs Semaphore, Paging, and Virtual Memory.',
    order: 40,
    content: `## Process vs Thread
- A **Process** has its own isolated memory space (code, data, heap, stack). Context switching between processes is heavier because page tables/TLB change.
- A **Thread** is a lightweight execution unit inside a process. Threads share code, data, and heap, while keeping separate stacks and registers.

## Deadlock Conditions (Coffman)
1. **Mutual Exclusion:** Resource cannot be shared.
2. **Hold and Wait:** Holding one resource while waiting for another.
3. **No Preemption:** Resources cannot be forcibly taken away.
4. **Circular Wait:** Closed chain of processes waiting on each other.

> **Interview Tip:** Breaking *Circular Wait* via strict lock ordering is the most practical way to prevent deadlocks in production code.

## Virtual Memory & Paging
- Maps virtual addresses to physical frames using Page Tables.
- **TLB (Translation Lookaside Buffer)** caches recent virtual-to-physical translations to avoid extra RAM lookups.
- **Thrashing** occurs when the OS spends more time swapping pages in/out of disk than executing instructions.`
  },
  {
    title: 'DBMS Complete Interview Notes (2026-27)',
    slug: 'dbms-interview-notes',
    category: 'dbms',
    itemType: 'guide',
    summary: 'ACID properties, Normalization (1NF–BCNF), B+ Tree Indexing, Isolation Levels, and Sharding.',
    order: 50,
    content: `## ACID Properties
- **Atomicity:** All operations in a transaction succeed or none take effect (Undo logs).
- **Consistency:** Database moves from one valid state to another respecting all constraints.
- **Isolation:** Concurrent transactions do not corrupt each other (MVCC / Locking).
- **Durability:** Committed changes survive crashes (Write-Ahead Logging / WAL).

## Normalization Quick Revision
- **1NF:** Atomic cell values, no repeating groups.
- **2NF:** 1NF + no partial dependency on a composite primary key.
- **3NF:** 2NF + no transitive dependency between non-key attributes.
- **BCNF:** Every determinant must be a candidate key.

## Indexing (Why B+ Trees?)
- All data pointers live at the leaf nodes, linked sequentially—making **range queries** (\`BETWEEN\`, \`>\`, \`<\`) fast and keeping tree height shallow (3–4 disk I/Os for millions of rows).`
  },
  {
    title: 'Computer Networks Interview Guide (2026-27)',
    slug: 'computer-networks-interview-guide',
    category: 'cn',
    itemType: 'guide',
    summary: 'What happens when you type a URL, TCP 3-Way Handshake, HTTP/HTTPS, TLS, DNS, and REST vs WebSockets.',
    order: 60,
    content: `## What Happens When You Type techupdates.me?
1. **DNS Resolution:** Browser cache -> OS cache -> Recursive Resolver -> Root -> TLD (\`.me\`) -> Authoritative DNS returns the IP address.
2. **TCP 3-Way Handshake:** \`SYN\` -> \`SYN-ACK\` -> \`ACK\` establishes a reliable connection.
3. **TLS Handshake (HTTPS):** Client and server agree on cipher suite, verify SSL certificate, and derive a symmetric session key.
4. **HTTP Request & Response:** Browser sends \`GET /\`, server responds with HTML/CSS/JS, and the browser renders the DOM.

## TCP vs UDP
- **TCP:** Connection-oriented, ordered delivery, congestion control (HTTP, SSH, DB queries).
- **UDP:** Connectionless, minimal overhead, lower latency (DNS, video streaming, WebRTC, gaming).`
  },
  {
    title: 'OOPS & SOLID Principles Interview Guide',
    slug: 'oops-solid-interview-guide',
    category: 'oops',
    itemType: 'guide',
    summary: 'Encapsulation, Abstraction, Inheritance, Polymorphism, Virtual Functions, and SOLID principles with C++ examples.',
    order: 70,
    content: `## 4 Pillars of OOP
- **Encapsulation:** Bundling data and methods while restricting direct access via access modifiers.
- **Abstraction:** Exposing essential interfaces while hiding internal implementation details.
- **Inheritance:** Reusing and extending behavior from a parent class.
- **Polymorphism:** Compile-time (function/operator overloading) and Runtime (method overriding via \`virtual\` functions and vtable).

## SOLID Principles
- **S – Single Responsibility:** One class, one reason to change.
- **O – Open/Closed:** Open for extension, closed for modification.
- **L – Liskov Substitution:** Subtypes must be safely substitutable for their base types.
- **I – Interface Segregation:** Prefer small, focused interfaces over fat ones.
- **D – Dependency Inversion:** Depend on abstractions, not concrete implementations.`
  },
  {
    title: 'Generative AI, RAG & ML Interview Guide (2026-27)',
    slug: 'genai-rag-ml-interview-guide',
    category: 'genai-ml',
    itemType: 'guide',
    summary: 'Transformers, Self-Attention, RAG Architecture, Vector Databases, Fine-Tuning vs Prompting, and Core ML.',
    order: 80,
    content: `## How Transformer Self-Attention Works
- Each token is projected into **Query (Q)**, **Key (K)**, and **Value (V)** vectors.
- Attention weights measure how strongly every token attends to every other token in parallel:
\`\`\`text
Attention(Q, K, V) = softmax((Q * K^T) / sqrt(d_k)) * V
\`\`\`

## RAG (Retrieval-Augmented Generation) Pipeline
1. **Ingestion:** Split documents into overlapping chunks, generate vector embeddings, and index them in a Vector DB.
2. **Retrieval:** Embed the user query and run Top-K cosine similarity or hybrid (BM25 + vector) search.
3. **Generation:** Inject retrieved chunks into the LLM prompt so answers stay grounded in up-to-date private data with lower hallucinations.

## Prompt Engineering vs RAG vs Fine-Tuning
- **Prompt Engineering:** Fastest way to steer format, tone, and reasoning (few-shot examples).
- **RAG:** Best when knowledge changes frequently or requires citations from external data.
- **Fine-Tuning (LoRA/QLoRA):** Best for teaching domain-specific style, strict output behavior, or compact specialized models.`
  }
];

async function run() {
  await connectDB();
  for (const item of starterItems) {
    await PrepItem.findOneAndUpdate(
      { slug: item.slug },
      { $setOnInsert: item },
      { upsert: true, new: true }
    );
  }
  console.log(`Seeded ${starterItems.length} starter Prep Hub resources safely (existing items preserved).`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});

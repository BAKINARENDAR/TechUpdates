# Operating System: Questions and Answers

All C programs were compiled and run on Linux; the output shown is the real output.

## 1. Introduction to Operating Systems

### Q1. What is an Operating System?

**Answer:** An **Operating System (OS)** is system software that acts as an interface between the user (and the user's applications) and the computer hardware. It manages hardware resources such as the CPU, memory, storage and I/O devices, and provides services that let programs run without dealing with the hardware directly. Windows, Linux, macOS, Android and iOS are all operating systems.

**Example:** When you open Google Chrome and search for a website, the OS gives Chrome CPU time, a region of memory and access to the network card. You never manage any of that hardware yourself.

### Q2. What are the goals of an Operating System?

**Answer:**

- **Convenience:** make the computer easy to use by hiding hardware complexity. You click *Print*; the OS talks to the printer for you.
- **Efficiency and throughput:** complete as many tasks as possible in the least time by keeping the CPU and devices busy. Spotify, a download and Chrome can all run smoothly together.
- **Resource management:** share the CPU, memory and devices fairly among programs and users.
- **Reliability and protection:** keep one faulty or malicious program from harming others or the system.

### Q3. What are the key functions of an Operating System?

**Answer:**

- **Process management:** creating, scheduling and terminating processes. CPU scheduling algorithms decide which process runs next.
- **Memory management:** allocating and freeing RAM for processes, and using paging, swapping and virtual memory when RAM is short.
- **Storage (file) management:** organising data on HDDs and SSDs using a file system such as NTFS, ext4 or APFS.
- **I/O device management:** controlling devices through drivers, buffering and spooling.
- **Resource management:** deciding which process gets a resource, for how long, and when it is released. If two users print at the same time, one job prints while the other waits in the queue.
- **Security and protection:** user authentication, access control (file permissions) and memory protection, so no process can read another process's memory without permission.

### Q4. What is the CPU and what are its parts?

**Answer:** The **CPU** is the brain of the computer. It executes program instructions, performs calculations, makes logical decisions and controls the other components.

| Part | Role | Example |
|---|---|---|
| Control Unit (CU) | Fetches each instruction from memory, decodes it and sends control signals to the ALU, registers and memory | To compute 10 + 20, the CU fetches the instruction, passes the numbers to the ALU and stores the result |
| Arithmetic Logic Unit (ALU) | Performs arithmetic (add, subtract, multiply, divide) and logical operations (AND, OR, NOT, comparisons) | Checks whether marks >= 35 |
| Registers and cache | Very fast storage inside or next to the CPU holding the data and instructions in use | Frequently used Word instructions stay in cache |

The CPU executes only what is in main memory (RAM), never directly from secondary storage. When you open Microsoft Word, the OS loads the needed parts of Word from the SSD into RAM, and the CPU fetches instructions from there.

## 2. Types of Operating Systems

### Q5. What are the types of Operating Systems?

**Answer:** The main types are compared below:

| Type | How it works | Pros | Cons | Example |
|---|---|---|---|---|
| Batch | Groups similar jobs and runs them one after another with no user interaction | Good for large repetitive work; resources stay busy | No interaction while running; errors found only at the end | Month-end salary processing for 5,000 employees |
| Time-sharing | Each user gets a small slice of CPU time (time quantum) in turn | Quick response for every user | Complex; needs protection; slows with too many users | Online judge running thousands of contest submissions |
| Distributed | Many independent computers on a network work as one system | Resource sharing, fault tolerance, easy expansion | Hard to manage; costly | Cloud photo storage across many data centres |
| Real-time (RTOS) | Tasks must finish within a fixed deadline | Very fast, predictable response | Specialised and harder to design | Airbags, pacemakers, drones (FreeRTOS, VxWorks, QNX) |
| Multiprogramming | Several programs in memory; CPU switches when one waits for I/O | Higher CPU utilisation and throughput | Needs more RAM and careful scheduling | Web server handling orders, inventory and payments |
| Network (NOS) | A central server manages files, printers and users on a network | Easy sharing and central control | Depends on the server; extra cost | Windows Server in a college lab |
| Mobile | Built for phones and tablets: touch, power saving, sensors, app sandboxing | Battery efficient; secure apps | Limited resources | Android, iOS |

### Q6. What is the difference between hard and soft real-time systems?

**Answer:** In a **hard** real-time system, missing a deadline is a system failure (airbags, pacemakers, flight control). In a **soft** real-time system, an occasional missed deadline only lowers quality (video streaming, online games).

### Q7. What is the difference between multiprogramming, multitasking, multiprocessing and multithreading?

**Answer:** They are often confused:

| Term | Meaning | Example |
|---|---|---|
| Multiprogramming | Several programs kept in memory; CPU switches only when the running one waits for I/O | Batch jobs sharing one CPU |
| Multitasking | CPU switches between tasks every few milliseconds using time slices, so all appear to run at once | Chrome, Spotify and Word open together on one core |
| Multiprocessing | Two or more CPUs or cores run different tasks truly at the same time (SMP in modern laptops and phones) | An 8-core laptop running 8 tasks in parallel |
| Multithreading | One process is divided into threads that run concurrently and share the process memory | WhatsApp receiving messages and downloading images at once |

## 3. Processes

### Q8. What is a process?

**Answer:** A **process** is a *program in execution*. A program is a passive file on disk; when you open it, the OS loads it into memory, gives it a process ID (PID), CPU time, memory and open files, and it becomes an active process. One program can create many processes, for example several Chrome windows.

### Q9. What is the difference between a program and a process?

**Answer:** The key differences are:

| Program | Process |
|---|---|
| Passive set of instructions stored on disk | Active instance of a program running in memory |
| Has no PID, CPU time or resources | Has a PID, PCB, memory, registers and open files |
| Exists until deleted | Exists only until it terminates |
| One program | Can create many processes from the same program |

### Q10. What are the sections of a process in memory?

**Answer:** Each process gets its own address space, divided into four sections:

| Section | Contains | Grows |
|---|---|---|
| Text (code) | The compiled instructions | Fixed size |
| Data | Global and static variables | Fixed size |
| Heap | Memory allocated at run time with malloc() or new | Upward |
| Stack | Function parameters, return addresses and local variables | Downward |

### Q11. What is a Process Control Block (PCB)?

**Answer:** When a process is created, the OS creates a **Process Control Block**, a kernel data structure that stores everything the OS needs to manage it: process ID, current state, program counter (address of the next instruction), CPU register values, scheduling information such as priority, memory-management information, accounting information and the list of open files and devices.

**Example:** You are editing in Microsoft Word and switch to Chrome. The OS saves Word's program counter, registers and memory details in Word's PCB. When you return, the OS reloads the PCB and Word continues exactly where you left off.

### Q12. What are the states of a process?

**Answer:** A process moves through these states during its lifetime:

- **New:** the process is being created; the OS assigns a PID and builds its PCB.
- **Ready:** in main memory, waiting for the CPU scheduler to pick it.
- **Running:** the CPU is executing it. From here it can finish (Terminated), be preempted back to Ready (time-out or higher-priority process), or move to Waiting.
- **Waiting (Blocked):** waiting for an event such as I/O completion. When the event occurs it goes back to **Ready**, not directly to Running.
- **Terminated:** finished; the OS frees its memory and removes its PCB.

Many systems add **Suspended Ready** and **Suspended Blocked** for processes the medium-term scheduler has swapped out to disk.

**Example (Instagram):** New when you tap the icon; Ready once loaded; Running while you scroll; Waiting when the network is slow; back to Ready when data arrives or when a phone call preempts it; Terminated when you close the app.

| Transition | Cause |
|---|---|
| New -> Ready | Process admitted by the long-term scheduler |
| Ready -> Running | Dispatcher gives it the CPU |
| Running -> Ready | Time slice over or a higher-priority process arrives (preemption) |
| Running -> Waiting | Requests I/O or waits for an event |
| Waiting -> Ready | I/O or event completes |
| Running -> Terminated | Process finishes or is killed |

### Q13. What are process queues and schedulers?

**Answer:** The OS keeps processes in queues: the **job queue** (all processes), the **ready queue** (in RAM, waiting for the CPU) and **device (I/O) queues**. Three schedulers move processes between them:

| Scheduler | Also called | Job | Runs |
|---|---|---|---|
| Long-term | Job scheduler | Picks jobs from disk and loads them into memory; controls the degree of multiprogramming | Rarely (seconds or minutes) |
| Short-term | CPU scheduler | Picks the next ready process for the CPU | Very often (milliseconds) |
| Medium-term | Swapper | Swaps processes out of memory and back in to reduce load | Occasionally |

### Q14. What is the dispatcher?

**Answer:** The **dispatcher** is the module that actually gives the CPU to the process chosen by the short-term scheduler. It performs the context switch, switches to user mode and jumps to the right instruction in the program. The time it takes is called **dispatch latency**.

### Q15. How are processes created with fork() and exec()?

**Answer:** In Linux, `fork()` creates a child that is a near-copy of the parent. fork() returns **0 in the child**, the **child's PID in the parent**, and **-1 on failure**. The child often calls `exec()` to load a different program, and the parent calls `wait()` to collect the child's exit status.

```c
#include <stdio.h>
#include <unistd.h>
#include <sys/wait.h>

int main() {
    pid_t pid = fork();

    if (pid < 0) {
        printf("fork failed\n");
    } else if (pid == 0) {
        printf("Child: fork() returned 0\n");
        execlp("echo", "echo", "Child ran echo using exec()", NULL);
    } else {
        wait(NULL);                     // parent waits for the child
        printf("Parent: fork() returned the child's PID (> 0)\n");
        printf("Parent: child finished\n");
    }
    return 0;
}
```

**Output:**

```text
Child: fork() returned 0
Child ran echo using exec()
Parent: fork() returned the child's PID (> 0)
Parent: child finished
```

The real PID value changes on every run, so the program prints a description instead of the number.

### Q16. What are zombie and orphan processes?

**Answer:**

- **Zombie process:** a child that has finished but whose parent has not yet called wait(); its entry stays in the process table. Many zombies can fill the process table.
- **Orphan process:** a child whose parent ended first; it is adopted by init / systemd (PID 1), which reaps it when it finishes.

### Q17. What is context switching?

**Answer:** **Context switching** is the procedure in which the CPU stops the running process, saves its state (registers, program counter and so on) in its PCB, and loads the saved state of another process from that process's PCB. It makes multitasking possible on a single CPU.

It is **pure overhead**: while states are saved and loaded, no user instruction runs, so its time should be kept small.

**Example:** You switch from Word (process A) to Chrome (process B). The OS saves Word's state into Word's PCB, loads Chrome's PCB and runs Chrome.

## 4. Threads and Virtual Machines

### Q18. What is a thread?

**Answer:** A **thread** is the smallest unit of execution within a process. A process can contain many threads; each has its own program counter, registers and stack, but all share the process's code, data and open files.

**Example:** In WhatsApp, one thread receives messages, another downloads images and another updates notifications, all inside the same process.

### Q19. What is the difference between a process and a thread?

**Answer:** The key differences are:

| Process | Thread |
|---|---|
| A program in execution | A unit of execution inside a process |
| Has its own address space | Shares the address space of its process |
| Heavyweight: creation and context switch are slow | Lightweight: creation and switch are fast |
| Communicates through IPC (pipes, shared memory) | Communicates directly through shared memory |
| A crash usually affects only that process | A crash in one thread can crash the whole process |
| Example: two Chrome windows | Example: tabs or tasks inside one app |

### Q20. Write a program that creates threads.

**Answer:** POSIX threads are created with `pthread_create()` and joined with `pthread_join()`. Each thread runs the same function with its own argument.

```c
#include <stdio.h>
#include <pthread.h>

void* task(void* arg) {
    int id = *(int*)arg;
    printf("Thread %d is running\n", id);
    return NULL;
}

int main() {
    pthread_t t[3];
    int ids[3] = {1, 2, 3};

    for (int i = 0; i < 3; i++) {
        pthread_create(&t[i], NULL, task, &ids[i]);
        pthread_join(t[i], NULL);       // join right away so the order is fixed
    }
    printf("All threads finished\n");
    return 0;
}
```

**Output:**

```text
Thread 1 is running
Thread 2 is running
Thread 3 is running
All threads finished
```

Joining each thread immediately keeps the output order fixed for this demo. Creating all three first and joining later makes them run in parallel, and the print order then changes between runs.

### Q21. What is the difference between user-level and kernel-level threads?

**Answer:** **User-level threads (ULTs)** are managed by a thread library in user space; the OS sees only the process. **Kernel-level threads (KLTs)** are created and scheduled by the kernel. Modern Linux, Windows and macOS threads are kernel-level.

| User-Level Threads | Kernel-Level Threads |
|---|---|
| Managed by a user-space library | Managed by the OS kernel |
| Kernel is unaware of them | Kernel knows and schedules each thread |
| Fast to create and switch (no system call) | Slower to create and switch (system calls needed) |
| One blocking call blocks the whole process | If one blocks, others keep running |
| Cannot run in parallel on multiple cores | Can run in parallel on multiple cores |
| Example: early green threads | Example: Linux pthreads, Windows threads |

### Q22. What are multithreading models?

**Answer:** They describe how user threads are mapped to kernel threads:

| Model | Mapping | Pros | Cons |
|---|---|---|---|
| Many-to-One | Many user threads -> one kernel thread | Fast, simple | One blocking call blocks all; no parallelism |
| One-to-One | Each user thread -> its own kernel thread | True parallelism (Linux, Windows) | Creating many threads is costly |
| Many-to-Many | Many user threads -> fewer or equal kernel threads | Flexible and parallel | Complex to implement |

### Q23. What is a virtual machine?

**Answer:** A **virtual machine** is a software version of a physical computer that lets several operating systems run independently on the same hardware. A **hypervisor** creates the VMs and divides the CPU, memory and devices among them.

**Example:** Your laptop runs Windows. Using VirtualBox you install Ubuntu as a VM: Windows is the **host**, Ubuntu is the **guest**, and VirtualBox is the hypervisor.

- **System VM:** a complete virtual computer running its own OS (Ubuntu inside VirtualBox).
- **Process VM:** runs a single program in a platform-independent environment (the JVM).
- **Cloud VM:** rented from a cloud provider (an AWS EC2 instance).

### Q24. What is the difference between Type 1 and Type 2 hypervisors?

**Answer:** The difference is where the hypervisor runs:

| Type 1 (bare-metal) | Type 2 (hosted) |
|---|---|
| Runs directly on the hardware | Runs as an application on a host OS |
| Faster and more efficient | Slower because of the host OS layer |
| Used in data centres and clouds | Used on personal computers for testing |
| Examples: VMware ESXi, Microsoft Hyper-V, Xen, KVM | Examples: VirtualBox, VMware Workstation |

### Q25. What is the difference between a virtual machine and a container?

**Answer:** Containers (such as Docker) are a lighter alternative to VMs:

| Virtual Machine | Container |
|---|---|
| Includes a full guest OS and kernel | Shares the host OS kernel |
| Heavy: gigabytes in size | Light: megabytes in size |
| Boots in minutes | Starts in seconds |
| Can run a different OS (Linux on Windows) | Cannot run a different kernel |
| Strong isolation | Process-level isolation |

## 5. CPU Scheduling

### Q26. What is CPU scheduling?

**Answer:** **CPU scheduling** is how the OS decides which ready process gets the CPU and for how long. Its goals are high CPU utilisation and throughput, and low turnaround, waiting and response times.

**Example:** Chrome, VS Code and Spotify are all ready. Only one can use a core at a time, so a scheduling algorithm decides which goes first.

### Q27. What is the difference between preemptive and non-preemptive scheduling?

**Answer:** The difference is whether the OS can take the CPU away from a running process:

| Preemptive | Non-Preemptive |
|---|---|
| OS can interrupt a running process | Process keeps the CPU until it finishes or blocks |
| Better response time; suits interactive systems | Simpler, fewer context switches |
| More context-switch overhead | Short jobs may wait behind long ones |
| Examples: Round Robin, SRTF, preemptive Priority | Examples: FCFS, SJF, non-preemptive Priority |

### Q28. What are the scheduling terms and their formulas?

**Answer:** Every scheduling question uses these terms:

| Term | Meaning | Formula |
|---|---|---|
| Arrival Time (AT) | When the process enters the ready queue | Given |
| Burst Time (BT) | CPU time the process needs | Given |
| Completion Time (CT) | When the process finishes | From the Gantt chart |
| Turnaround Time (TAT) | Total time from arrival to completion | TAT = CT - AT |
| Waiting Time (WT) | Time spent waiting in the ready queue | WT = TAT - BT |
| Response Time (RT) | Time from arrival until the first run | RT = First start time - AT |
| Throughput | Processes completed per unit time | Number of processes / total time |
| CPU utilisation | Percentage of time the CPU is busy | Busy time / total time x 100 |

A **Gantt chart** is a bar chart showing which process runs on the CPU in each time interval. All scheduling examples below use the same four processes, so the algorithms can be compared:

| Process | Arrival Time | Burst Time | Priority (lower = higher) |
|---|---|---|---|
| P1 | 0 | 8 | 3 |
| P2 | 1 | 4 | 1 |
| P3 | 2 | 9 | 4 |
| P4 | 3 | 5 | 2 |

### Q29. Solve FCFS scheduling with a program.

**Answer:** **First-Come, First-Served (FCFS)** is non-preemptive: the process that arrives first runs first and keeps the CPU until it finishes. It is simple and causes no starvation, but a long process at the front makes short ones wait (the **convoy effect**), raising the average waiting time. Used in batch systems and print queues.

**Gantt chart:** `| P1 0-8 | P2 8-12 | P3 12-21 | P4 21-26 |`

```c
#include <stdio.h>

#define N 4
int at[N] = {0, 1, 2, 3};
int bt[N] = {8, 4, 9, 5};
int pr[N] = {3, 1, 4, 2};     /* lower number = higher priority */
int ct[N], st[N];

void report(void) {
    float twt = 0, ttat = 0;
    printf("P   AT  BT  CT  TAT  WT  RT\n");
    for (int i = 0; i < N; i++) {
        int tat = ct[i] - at[i], wt = tat - bt[i], rt = st[i] - at[i];
        twt += wt; ttat += tat;
        printf("P%d  %2d  %2d  %2d  %3d  %2d  %2d\n", i + 1, at[i], bt[i], ct[i], tat, wt, rt);
    }
    printf("Average TAT = %.2f, Average WT = %.2f\n", ttat / N, twt / N);
}

int main() {
    int t = 0;
    for (int i = 0; i < N; i++) {         /* already sorted by arrival */
        if (t < at[i]) t = at[i];
        st[i] = t;
        t += bt[i];
        ct[i] = t;
    }
    printf("FCFS\n");
    report();
    return 0;
}
```

**Output:**

```text
FCFS
P   AT  BT  CT  TAT  WT  RT
P1   0   8   8    8   0   0
P2   1   4  12   11   7   7
P3   2   9  21   19  10  10
P4   3   5  26   23  18  18
Average TAT = 15.25, Average WT = 8.75
```

### Q30. Solve SJF (non-preemptive) scheduling with a program.

**Answer:** **Shortest Job First (SJF)** is non-preemptive: among the processes that have arrived, the one with the smallest burst time runs next (FCFS breaks ties). It gives the minimum average waiting time of all non-preemptive algorithms, but burst times must be known or predicted, and long processes can starve.

**Gantt chart:** `| P1 0-8 | P2 8-12 | P4 12-17 | P3 17-26 |`

```c
#include <stdio.h>

#define N 4
int at[N] = {0, 1, 2, 3};
int bt[N] = {8, 4, 9, 5};
int pr[N] = {3, 1, 4, 2};     /* lower number = higher priority */
int ct[N], st[N];

void report(void) {
    float twt = 0, ttat = 0;
    printf("P   AT  BT  CT  TAT  WT  RT\n");
    for (int i = 0; i < N; i++) {
        int tat = ct[i] - at[i], wt = tat - bt[i], rt = st[i] - at[i];
        twt += wt; ttat += tat;
        printf("P%d  %2d  %2d  %2d  %3d  %2d  %2d\n", i + 1, at[i], bt[i], ct[i], tat, wt, rt);
    }
    printf("Average TAT = %.2f, Average WT = %.2f\n", ttat / N, twt / N);
}

int main() {
    int done[N] = {0}, t = 0, finished = 0;
    while (finished < N) {
        int k = -1;
        for (int i = 0; i < N; i++)
            if (!done[i] && at[i] <= t && (k == -1 || bt[i] < bt[k])) k = i;
        if (k == -1) { t++; continue; }
        st[k] = t;
        t += bt[k];
        ct[k] = t;
        done[k] = 1;
        finished++;
    }
    printf("SJF (non-preemptive)\n");
    report();
    return 0;
}
```

**Output:**

```text
SJF (non-preemptive)
P   AT  BT  CT  TAT  WT  RT
P1   0   8   8    8   0   0
P2   1   4  12   11   7   7
P3   2   9  26   24  15  15
P4   3   5  17   14   9   9
Average TAT = 14.25, Average WT = 7.75
```

### Q31. Solve SRTF (preemptive SJF) scheduling with a program.

**Answer:** **Shortest Remaining Time First (SRTF)** is the preemptive version of SJF. The CPU always runs the process with the shortest *remaining* time; a newly arrived shorter process preempts the running one. It gives the lowest average waiting time, at the cost of more context switches and possible starvation of long jobs.

**Gantt chart:** `| P1 0-1 | P2 1-5 | P4 5-10 | P1 10-17 | P3 17-26 |`

```c
#include <stdio.h>

#define N 4
int at[N] = {0, 1, 2, 3};
int bt[N] = {8, 4, 9, 5};
int pr[N] = {3, 1, 4, 2};     /* lower number = higher priority */
int ct[N], st[N];

void report(void) {
    float twt = 0, ttat = 0;
    printf("P   AT  BT  CT  TAT  WT  RT\n");
    for (int i = 0; i < N; i++) {
        int tat = ct[i] - at[i], wt = tat - bt[i], rt = st[i] - at[i];
        twt += wt; ttat += tat;
        printf("P%d  %2d  %2d  %2d  %3d  %2d  %2d\n", i + 1, at[i], bt[i], ct[i], tat, wt, rt);
    }
    printf("Average TAT = %.2f, Average WT = %.2f\n", ttat / N, twt / N);
}

int main() {
    int rem[N], started[N] = {0}, finished = 0, t = 0;
    for (int i = 0; i < N; i++) rem[i] = bt[i];
    while (finished < N) {
        int k = -1;
        for (int i = 0; i < N; i++)
            if (rem[i] > 0 && at[i] <= t && (k == -1 || rem[i] < rem[k])) k = i;
        if (k == -1) { t++; continue; }
        if (!started[k]) { st[k] = t; started[k] = 1; }
        rem[k]--;                       /* run for one time unit */
        t++;
        if (rem[k] == 0) { ct[k] = t; finished++; }
    }
    printf("SRTF (preemptive SJF)\n");
    report();
    return 0;
}
```

**Output:**

```text
SRTF (preemptive SJF)
P   AT  BT  CT  TAT  WT  RT
P1   0   8  17   17   9   0
P2   1   4   5    4   0   0
P3   2   9  26   24  15  15
P4   3   5  10    7   2   2
Average TAT = 13.00, Average WT = 6.50
```

### Q32. Solve Round Robin scheduling with a program.

**Answer:** **Round Robin (RR)** is preemptive. Each process gets the CPU for at most one **time quantum**; if it has not finished, it goes to the back of the ready queue. It is fair with good response time, so it suits time-sharing systems. A very small quantum causes too many context switches; a very large one makes RR behave like FCFS. Convention: a process that arrives during a time slice joins the queue **before** the preempted process.

**Time quantum = 3. Gantt chart:** `| P1 0-3 | P2 3-6 | P3 6-9 | P4 9-12 | P1 12-15 | P2 15-16 | P3 16-19 | P4 19-21 | P1 21-23 | P3 23-26 |`

```c
#include <stdio.h>

#define N 4
int at[N] = {0, 1, 2, 3};
int bt[N] = {8, 4, 9, 5};
int pr[N] = {3, 1, 4, 2};     /* lower number = higher priority */
int ct[N], st[N];

void report(void) {
    float twt = 0, ttat = 0;
    printf("P   AT  BT  CT  TAT  WT  RT\n");
    for (int i = 0; i < N; i++) {
        int tat = ct[i] - at[i], wt = tat - bt[i], rt = st[i] - at[i];
        twt += wt; ttat += tat;
        printf("P%d  %2d  %2d  %2d  %3d  %2d  %2d\n", i + 1, at[i], bt[i], ct[i], tat, wt, rt);
    }
    printf("Average TAT = %.2f, Average WT = %.2f\n", ttat / N, twt / N);
}

int main() {
    int q = 3, rem[N], started[N] = {0}, inq[N] = {0};
    int queue[100], front = 0, rear = 0, t = 0, finished = 0, next = 0;
    for (int i = 0; i < N; i++) rem[i] = bt[i];

    while (next < N && at[next] <= t) { queue[rear++] = next; inq[next++] = 1; }
    while (finished < N) {
        if (front == rear) { t = at[next]; queue[rear++] = next; inq[next++] = 1; continue; }
        int k = queue[front++];
        if (!started[k]) { st[k] = t; started[k] = 1; }
        int run = rem[k] < q ? rem[k] : q;
        t += run;
        rem[k] -= run;
        /* processes that arrived during this slice join first */
        while (next < N && at[next] <= t) { queue[rear++] = next; inq[next++] = 1; }
        if (rem[k] > 0) queue[rear++] = k;
        else { ct[k] = t; finished++; }
    }
    printf("Round Robin (quantum = %d)\n", q);
    report();
    return 0;
}
```

**Output:**

```text
Round Robin (quantum = 3)
P   AT  BT  CT  TAT  WT  RT
P1   0   8  23   23  15   0
P2   1   4  16   15  11   2
P3   2   9  26   24  15   4
P4   3   5  21   18  13   6
Average TAT = 20.00, Average WT = 13.50
```

### Q33. Solve Priority scheduling (preemptive) with a program.

**Answer:** Each process has a priority and the CPU runs the highest-priority ready process first, with FCFS as the tie-breaker. Here a **lower number means higher priority**. It can be preemptive (a newly arrived higher-priority process interrupts the running one) or non-preemptive. Its weakness is **starvation** of low-priority processes, solved by **aging**: gradually raising the priority of processes that have waited a long time.

**Gantt chart:** `| P1 0-1 | P2 1-5 | P4 5-10 | P1 10-17 | P3 17-26 |`

```c
#include <stdio.h>

#define N 4
int at[N] = {0, 1, 2, 3};
int bt[N] = {8, 4, 9, 5};
int pr[N] = {3, 1, 4, 2};     /* lower number = higher priority */
int ct[N], st[N];

void report(void) {
    float twt = 0, ttat = 0;
    printf("P   AT  BT  CT  TAT  WT  RT\n");
    for (int i = 0; i < N; i++) {
        int tat = ct[i] - at[i], wt = tat - bt[i], rt = st[i] - at[i];
        twt += wt; ttat += tat;
        printf("P%d  %2d  %2d  %2d  %3d  %2d  %2d\n", i + 1, at[i], bt[i], ct[i], tat, wt, rt);
    }
    printf("Average TAT = %.2f, Average WT = %.2f\n", ttat / N, twt / N);
}

int main() {
    int rem[N], started[N] = {0}, finished = 0, t = 0;
    for (int i = 0; i < N; i++) rem[i] = bt[i];
    while (finished < N) {
        int k = -1;
        for (int i = 0; i < N; i++)
            if (rem[i] > 0 && at[i] <= t && (k == -1 || pr[i] < pr[k])) k = i;
        if (k == -1) { t++; continue; }
        if (!started[k]) { st[k] = t; started[k] = 1; }
        rem[k]--;
        t++;
        if (rem[k] == 0) { ct[k] = t; finished++; }
    }
    printf("Priority (preemptive)\n");
    report();
    return 0;
}
```

**Output:**

```text
Priority (preemptive)
P   AT  BT  CT  TAT  WT  RT
P1   0   8  17   17   9   0
P2   1   4   5    4   0   0
P3   2   9  26   24  15  15
P4   3   5  10    7   2   2
Average TAT = 13.00, Average WT = 6.50
```

### Q34. Compare the CPU scheduling algorithms.

**Answer:** Results for the same four processes (from the programs above), plus the main traits of each algorithm:

| Algorithm | Type | Avg WT | Avg TAT | Starvation | Best for |
|---|---|---|---|---|---|
| FCFS | Non-preemptive | 8.75 | 15.25 | No | Batch systems, print queues |
| SJF | Non-preemptive | 7.75 | 14.25 | Yes (long jobs) | Known burst times |
| SRTF | Preemptive | 6.50 | 13.00 | Yes (long jobs) | Minimum average waiting time |
| Round Robin (q = 3) | Preemptive | 13.50 | 20.00 | No | Time-sharing, interactive systems |
| Priority (preemptive) | Preemptive | 6.50 | 13.00 | Yes (fixed by aging) | Real-time and system tasks |

### Q35. What are multilevel queue and multilevel feedback queue scheduling?

**Answer:** A **multilevel queue** splits the ready queue into separate queues (for example system, interactive and batch), each with its own algorithm, and schedules between queues by priority. Processes stay in their queue.

A **multilevel feedback queue (MLFQ)** lets processes move between queues: a process that uses too much CPU drops to a lower queue, and one that waits too long moves up (aging). Most real operating systems use a variation of MLFQ.
## 6. Process Synchronization

### Q36. What is concurrency?

**Answer:** **Concurrency** is the ability of the OS to make progress on several processes or threads in overlapping time by sharing the CPU and other resources. A single core runs one instruction at a time, but switching is so fast that tasks appear simultaneous. To do this safely the OS relies on mutual exclusion, synchronization, deadlock handling and fairness.

### Q37. What is process synchronization?

**Answer:** Process synchronization coordinates processes that access shared resources, so that data stays consistent and race conditions and deadlocks are avoided.

- **Independent process:** shares no data with others, so it needs no synchronization.
- **Cooperating process:** shares data or resources, so it must be synchronized. Example: many users updating balances in the same online banking database.

### Q38. What is a race condition? Show it with a program.

**Answer:** A **race condition** happens when two or more processes or threads access and change shared data at the same time and the result depends on the order in which they run. `count++` is really three steps (load, add, store), so two threads can overwrite each other's update.

Below, two threads each add 1 to a shared counter one million times. Without a lock updates are lost; with a mutex the answer is always 2000000.

```c
#include <stdio.h>
#include <pthread.h>

#define N 1000000
volatile long unsafe_count = 0;
long safe_count = 0;
pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;

void* add_unsafe(void* a) {
    for (int i = 0; i < N; i++) unsafe_count++;      /* not atomic */
    return NULL;
}

void* add_safe(void* a) {
    for (int i = 0; i < N; i++) {
        pthread_mutex_lock(&lock);
        safe_count++;
        pthread_mutex_unlock(&lock);
    }
    return NULL;
}

int main() {
    pthread_t t1, t2;

    pthread_create(&t1, NULL, add_unsafe, NULL);
    pthread_create(&t2, NULL, add_unsafe, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("Without lock: %ld (expected 2000000)\n", unsafe_count);

    pthread_create(&t1, NULL, add_safe, NULL);
    pthread_create(&t2, NULL, add_safe, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("With mutex:   %ld\n", safe_count);
    return 0;
}
```

**Output:**

```text
Without lock: 1043453 (expected 2000000)
With mutex:   2000000
```

The "without lock" number changes on every run (and can occasionally be correct on a lightly loaded machine); the mutex result is always 2000000.

### Q39. What is the critical section problem?

**Answer:** A **critical section** is the part of a program that accesses shared data. The critical section problem is to design a protocol so that only one process at a time runs in its critical section. Every process follows: **entry section -> critical section -> exit section -> remainder section**.

Any correct solution must satisfy three requirements:

- **Mutual exclusion:** only one process can be inside the critical section at a time.
- **Progress:** if no process is inside, one of the waiting processes must be allowed in without unnecessary delay; processes in their remainder sections cannot block it.
- **Bounded waiting:** there is a limit on how many times others can enter before a waiting process gets its turn, so no process starves.

**Example:** Two ATMs update the same account balance. The update is the critical section; only one ATM may perform it at a time.

### Q40. Why does a simple lock variable fail?

**Answer:** A shared variable `lock` is 0 when free and 1 when busy. A process waits while `lock == 1`, then sets `lock = 1`, enters, and sets it to 0 on exit. It does **not** guarantee mutual exclusion, because checking and setting the lock are two separate steps: P1 sees lock = 0 and is preempted before setting it; P2 also sees lock = 0; both enter the critical section.

### Q41. What is Peterson's solution?

**Answer:** Peterson's solution solves the critical section problem for **two processes** using two shared variables: `flag[2]` (who wants to enter) and `turn` (whose turn it is). It satisfies mutual exclusion, progress and bounded waiting in theory. On modern CPUs that reorder memory operations it needs memory barriers, so real systems use hardware instructions instead.

```c
// Code for process i (the other process is j = 1 - i)
flag[i] = true;          // I want to enter
turn = j;                // but let the other go first
while (flag[j] && turn == j)
    ;                    // busy wait

/* critical section */

flag[i] = false;         // exit section

/* remainder section */
```

### Q42. What hardware support exists for synchronization?

**Answer:** Modern CPUs provide atomic instructions such as **Test-and-Set** and **Compare-and-Swap (CAS)**, which read and update a memory word in one indivisible step. Mutex locks and semaphores are built on them.

```c
// Test-and-Set lock
bool test_and_set(bool *target) {   // runs atomically in hardware
    bool old = *target;
    *target = true;
    return old;
}

while (test_and_set(&lock))
    ;                               // spin until lock was false
/* critical section */
lock = false;
```

### Q43. What is a semaphore?

**Answer:** A **semaphore** is an integer variable used for synchronization that can be changed only through two atomic operations:

- **wait(S)** (P or down): decrement S. If the resource is not available, the process waits. In the classic definition the process busy-waits (`while (S <= 0); S--;`); in the blocking version used by real OSs, S is decremented and the process sleeps in a queue if S becomes negative.
- **signal(S)** (V or up): increment S and, if any process is waiting, wake one.

**Example:** Two processes want the same printer and S = 1. The first calls wait(S), S becomes 0 and it prints. The second calls wait(S) and waits until the first calls signal(S).

### Q44. What is the difference between binary and counting semaphores?

**Answer:** The difference is the range of values:

| Binary Semaphore | Counting Semaphore |
|---|---|
| Value is 0 or 1 | Value ranges from 0 to N |
| Used for mutual exclusion on one resource | Used for N identical resources |
| Example: one shared printer | Example: a lab with 5 printers lets 5 users print; the sixth waits |

### Q45. What is the difference between a mutex and a semaphore?

**Answer:** A **mutex** (mutual exclusion lock) is acquired before a critical section and released after it; only the thread that locked it may unlock it. A **spinlock** is a mutex that busy-waits instead of sleeping, useful only for very short critical sections on multicore systems.

| Mutex | Semaphore |
|---|---|
| A locking mechanism | A signalling mechanism |
| Only the owner can unlock it | Any process can signal it |
| Values: locked or unlocked | Integer value (binary or counting) |
| Protects one resource | Can manage several identical resources |
| Example: pthread_mutex_t | Example: sem_t with sem_wait() / sem_post() |

### Q46. What is a monitor?

**Answer:** A **monitor** is a high-level language construct that bundles shared data with the procedures that use it and guarantees that only one process runs inside the monitor at a time. **Condition variables** (`wait()` and `signal()`) let a process sleep until a condition holds. Java's synchronized methods work this way.

## 7. Classic Synchronization Problems

### Q47. What is the printer-spooler problem?

**Answer:** Several processes share one printer. The **spooler** keeps print requests in a spooler directory and sends them to the printer one by one. Each process adds its file with four steps:

1. `LOAD Ri, M[IN]`: copy the shared index IN (next free slot) into register Ri.
2. `STORE SD[Ri], "FILE_NAME"`: write the file name into slot Ri.
3. `INCR Ri`: increment Ri.
4. `STORE M[IN], Ri`: write the new value back to IN.

If P1 is preempted after loading IN = 3 and P2 also loads IN = 3, both write into slot 3 and one print request is lost. Protecting the four steps with a mutex or binary semaphore solves it.

### Q48. Solve the producer-consumer (bounded buffer) problem with a program.

**Answer:** A producer puts items into a shared buffer of fixed size and a consumer removes them. The producer waits when the buffer is full, the consumer waits when it is empty, and both must not change the buffer at the same time. Three semaphores solve it: **empty** (free slots, starts at N), **full** (filled slots, starts at 0) and **mutex** (starts at 1).

- **Producer:** wait(empty), lock mutex, add item, unlock mutex, signal(full).
- **Consumer:** wait(full), lock mutex, remove item, unlock mutex, signal(empty).

**Example:** A YouTube server (producer) places video chunks in a buffer while your phone (consumer) plays them.

```c
#include <stdio.h>
#include <pthread.h>
#include <semaphore.h>

#define SIZE 3
#define ITEMS 5
int buffer[SIZE], in = 0, out = 0;
sem_t empty, full;
pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;
int produced[ITEMS], consumed[ITEMS];

void* producer(void* a) {
    for (int i = 1; i <= ITEMS; i++) {
        sem_wait(&empty);                 /* wait for a free slot */
        pthread_mutex_lock(&mutex);
        buffer[in] = i;
        in = (in + 1) % SIZE;
        pthread_mutex_unlock(&mutex);
        sem_post(&full);                  /* one more filled slot */
    }
    return NULL;
}

void* consumer(void* a) {
    for (int i = 0; i < ITEMS; i++) {
        sem_wait(&full);                  /* wait for an item */
        pthread_mutex_lock(&mutex);
        consumed[i] = buffer[out];
        out = (out + 1) % SIZE;
        pthread_mutex_unlock(&mutex);
        sem_post(&empty);                 /* one more free slot */
    }
    return NULL;
}

int main() {
    pthread_t p, c;
    sem_init(&empty, 0, SIZE);
    sem_init(&full, 0, 0);
    pthread_create(&p, NULL, producer, NULL);
    pthread_create(&c, NULL, consumer, NULL);
    pthread_join(p, NULL);
    pthread_join(c, NULL);

    printf("Buffer size %d, items produced 1 to %d\n", SIZE, ITEMS);
    printf("Consumed in order:");
    for (int i = 0; i < ITEMS; i++) printf(" %d", consumed[i]);
    printf("\nNo item lost or duplicated\n");
    return 0;
}
```

**Output:**

```text
Buffer size 3, items produced 1 to 5
Consumed in order: 1 2 3 4 5
No item lost or duplicated
```

### Q49. What is the readers-writers problem?

**Answer:** Many readers and writers share a file or database. Any number of readers may read at the same time, but a writer needs exclusive access. The classic solution uses `readCount`, a `mutex` protecting it, and a semaphore `wrt`.

This version favours readers, so a steady stream of readers can **starve writers**; a writers-preference version can starve readers instead. Fair versions queue both in FIFO order.

**Example:** Many students read exam results at once. When the administrator updates marks, no student can read until the update finishes.

```c
// Shared: int readCount = 0; semaphore mutex = 1, wrt = 1;

// Reader
wait(mutex);
readCount++;
if (readCount == 1)
    wait(wrt);           // first reader locks out writers
signal(mutex);

/* reading */

wait(mutex);
readCount--;
if (readCount == 0)
    signal(wrt);         // last reader lets writers in
signal(mutex);

// Writer
wait(wrt);
/* writing */
signal(wrt);
```

### Q50. What is the dining philosophers problem?

**Answer:** Five philosophers sit around a table with one chopstick between each pair. A philosopher needs both the left and right chopsticks to eat. If all five pick up their left chopstick at the same moment, each waits forever for the right one: a **deadlock**.

**Solutions:**

- Allow at most four philosophers at the table at once.
- Make one philosopher (or every odd one) pick up the right chopstick first, breaking the circular wait.
- Pick up both chopsticks only when both are free (inside a monitor).

```c
// Philosopher i, avoiding deadlock: the last philosopher picks up in reverse order
void philosopher(int i) {
    int left = i, right = (i + 1) % 5;
    int first  = (i == 4) ? right : left;
    int second = (i == 4) ? left  : right;

    while (1) {
        think();
        wait(chopstick[first]);
        wait(chopstick[second]);
        eat();
        signal(chopstick[second]);
        signal(chopstick[first]);
    }
}
```

## 8. Inter-Process Communication (IPC)

### Q51. What is IPC and what are its methods?

**Answer:** IPC lets processes exchange data and coordinate. The main mechanisms are shared memory, message passing and pipes (plus sockets and signals).

**Example:** One process reads temperature from a sensor and another shows it on a dashboard; IPC carries the value between them.

| Shared Memory | Message Passing |
|---|---|
| OS maps one memory region into both processes | Processes send and receive messages through the kernel |
| Kernel involved only when the region is created | Kernel involved in every send() and receive() |
| Very fast | Slower, but simpler |
| Processes must synchronize (semaphores, mutexes) | Synchronization is built into send/receive |
| Best for large data on one machine | Best for small messages and across machines |
| Example: process A writes temperature, process B reads it | Example: sensor sends "Temperature = 28 C" to a queue |

### Q52. What is a pipe? Show it with a program.

**Answer:** A **pipe** is a one-way communication channel: data written at one end is read at the other, in FIFO order.

- **Unnamed (ordinary) pipe:** temporary, exists only while the processes run, used between related processes such as parent and child, created with `pipe()`.
- **Named pipe (FIFO):** has a name in the file system and stays until deleted, so unrelated processes can use it; created with `mkfifo`.

Below, the parent writes into the pipe and the child reads from it.

```c
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>

int main() {
    int fd[2];                      /* fd[0] = read end, fd[1] = write end */
    char buf[64];
    pipe(fd);

    if (fork() == 0) {              /* child: reader */
        close(fd[1]);
        int n = read(fd[0], buf, sizeof(buf) - 1);
        buf[n] = '\0';
        printf("Child received: %s\n", buf);
        close(fd[0]);
    } else {                        /* parent: writer */
        close(fd[0]);
        const char *msg = "Hello from parent";
        write(fd[1], msg, strlen(msg));
        close(fd[1]);
        wait(NULL);
        printf("Parent: message sent through the pipe\n");
    }
    return 0;
}
```

**Output:**

```text
Child received: Hello from parent
Parent: message sent through the pipe
```

## 9. Deadlocks

### Q53. What is a deadlock?

**Answer:** A **deadlock** is a situation in which two or more processes are blocked forever, because each holds a resource and waits for a resource held by another process in the group.

**Example:** P1 holds the printer and waits for the scanner, while P2 holds the scanner and waits for the printer. Neither can continue.

### Q54. What are the necessary conditions for deadlock (Coffman conditions)?

**Answer:** A deadlock can occur only if **all four** hold at the same time:

- **Mutual exclusion:** at least one resource can be used by only one process at a time.
- **Hold and wait:** a process holds at least one resource while waiting for another.
- **No preemption:** a resource cannot be taken away; it must be released voluntarily.
- **Circular wait:** there is a cycle P1 -> P2 -> ... -> Pn -> P1 in which each waits for a resource held by the next.

### Q55. What is a Resource Allocation Graph (RAG)?

**Answer:** A RAG shows processes as circles and resources as boxes. An arrow from a **resource to a process** means the process holds it; an arrow from a **process to a resource** means it is requesting it. If every resource has one instance, a cycle means **deadlock**; with several instances, a cycle means deadlock is **possible**.

### Q56. What are the methods of handling deadlocks?

**Answer:** There are four approaches:

| Method | Idea | Example |
|---|---|---|
| Prevention | Make sure at least one Coffman condition can never hold | Request resources in a fixed numeric order |
| Avoidance | Grant a request only if the system stays in a safe state | Banker's algorithm |
| Detection and recovery | Let deadlocks happen, detect them, then recover | Kill a process or preempt its resources |
| Ignorance (Ostrich algorithm) | Assume deadlocks are rare and ignore them | Most desktop OSs (Windows, Linux) |

### Q57. How can deadlock be prevented?

**Answer:** Break one of the four conditions:

- **Break mutual exclusion:** make resources shareable where possible (read-only files); not possible for printers.
- **Break hold and wait:** request all resources at once before starting, or release everything before requesting more.
- **Break no preemption:** if a request cannot be granted, take back the resources the process already holds.
- **Break circular wait:** number all resource types and require processes to request them in increasing order. This is the most practical method.

### Q58. What is the Banker's algorithm? Solve it with a program.

**Answer:** In **deadlock avoidance**, each process declares the maximum of each resource it may need. Before granting a request, the OS checks that the system stays in a **safe state**: there is at least one order (a **safe sequence**) in which every process can get its maximum need and finish. The Banker's algorithm uses the **Allocation**, **Max**, **Need = Max - Allocation** and **Available** matrices.

Example: 5 processes, resources A, B, C with total instances 10, 5, 7.

```c
#include <stdio.h>

#define P 5
#define R 3

int main() {
    int alloc[P][R] = {{0,1,0}, {2,0,0}, {3,0,2}, {2,1,1}, {0,0,2}};
    int max[P][R]   = {{7,5,3}, {3,2,2}, {9,0,2}, {2,2,2}, {4,3,3}};
    int avail[R]    = {3, 3, 2};
    int need[P][R], finish[P] = {0}, seq[P], count = 0;

    printf("Process  Need (A B C)\n");
    for (int i = 0; i < P; i++) {
        for (int j = 0; j < R; j++) need[i][j] = max[i][j] - alloc[i][j];
        printf("P%d       %d %d %d\n", i, need[i][0], need[i][1], need[i][2]);
    }

    while (count < P) {
        int found = 0;
        for (int i = 0; i < P; i++) {
            if (finish[i]) continue;
            int ok = 1;
            for (int j = 0; j < R; j++)
                if (need[i][j] > avail[j]) { ok = 0; break; }
            if (ok) {
                for (int j = 0; j < R; j++) avail[j] += alloc[i][j];
                finish[i] = 1;
                seq[count++] = i;
                found = 1;
            }
        }
        if (!found) { printf("System is NOT in a safe state\n"); return 0; }
    }

    printf("System is in a SAFE state\nSafe sequence: ");
    for (int i = 0; i < P; i++) printf("P%d%s", seq[i], i < P - 1 ? " -> " : "\n");
    return 0;
}
```

**Output:**

```text
Process  Need (A B C)
P0       7 4 3
P1       1 2 2
P2       6 0 0
P3       0 1 1
P4       4 3 1
System is in a SAFE state
Safe sequence: P1 -> P3 -> P4 -> P0 -> P2
```

Input tables used by the program:

| Process | Allocation (A B C) | Max (A B C) | Need (A B C) |
|---|---|---|---|
| P0 | 0 1 0 | 7 5 3 | 7 4 3 |
| P1 | 2 0 0 | 3 2 2 | 1 2 2 |
| P2 | 3 0 2 | 9 0 2 | 6 0 0 |
| P3 | 2 1 1 | 2 2 2 | 0 1 1 |
| P4 | 0 0 2 | 4 3 3 | 4 3 1 |

Available at the start = (3, 3, 2).

### Q59. What is deadlock detection and recovery?

**Answer:** The OS lets deadlocks happen, periodically looks for a cycle (in a **wait-for graph** for single-instance resources, or with a Banker's-like detection algorithm for multiple instances), and then recovers by:

- **Process termination:** abort all deadlocked processes, or abort them one at a time until the cycle breaks.
- **Resource preemption:** take resources from a victim process and roll it back to a safe point (avoiding starvation of the same victim).

### Q60. What is the difference between deadlock and starvation?

**Answer:** The key differences are:

| Deadlock | Starvation |
|---|---|
| Processes wait forever for each other | A process waits indefinitely while others are preferred |
| No process in the group can move | The system as a whole keeps making progress |
| Caused by the four Coffman conditions | Caused by unfair scheduling (for example low priority) |
| Fixed by prevention, avoidance or recovery | Fixed by aging |
| Example: P1 and P2 each hold what the other needs | Example: a low-priority job never gets the CPU |

## 10. Memory Management

### Q61. What is memory management?

**Answer:** Memory management is the OS function that allocates, tracks, protects and frees main memory (RAM) for processes. It gives each process enough memory, stops processes from touching each other's memory, allows sharing when needed and keeps fragmentation low.

**Example:** Chrome, Spotify and VS Code run together; the OS gives each its own memory space so they do not interfere.

### Q62. What is the memory hierarchy?

**Answer:** Memory is arranged by speed, cost and capacity. The CPU looks first in registers, then cache, then RAM, and finally secondary storage. Frequently used data stays in the faster levels.

| Level | Speed | Size | Volatile | Notes |
|---|---|---|---|---|
| Registers | Fastest | Bytes | Yes | Inside the CPU |
| Cache (L1, L2, L3) | Very fast | KB to MB | Yes | Holds recently used instructions and data |
| Main memory (RAM) | Fast | GB | Yes | Program must be here for the CPU to run it |
| Secondary storage (SSD/HDD) | Slow | Hundreds of GB to TB | No | Permanent; CPU cannot execute from it directly |

### Q63. What is the difference between logical and physical addresses?

**Answer:** The CPU generates **logical (virtual) addresses**; the memory unit sees **physical addresses**. The **Memory Management Unit (MMU)**, a hardware unit, translates logical to physical at run time. In the simplest scheme a **relocation (base) register** is added to every logical address, and a **limit register** makes sure the address stays inside the process.

| Logical Address | Physical Address |
|---|---|
| Generated by the CPU | Actual location in RAM |
| Seen by the program | Seen by the memory unit |
| Set of all = logical address space | Set of all = physical address space |
| Translated by the MMU | Result of the translation |
| Example: 346 | Example: base 14000 + 346 = 14346 |

### Q64. What is contiguous memory allocation?

**Answer:** Each process is stored in one continuous block of memory. It is simple but suffers from fragmentation.

- **Fixed (static) partitioning:** memory is divided into fixed-size partitions before execution, one process per partition. A 3 MB process in a 4 MB partition wastes 1 MB (internal fragmentation), and the number of processes is limited to the number of partitions.
- **Dynamic (variable) partitioning:** each process gets exactly the memory it needs. No internal fragmentation, but as processes come and go, free memory breaks into scattered holes (external fragmentation).

**Non-contiguous allocation** (paging, segmentation) lets parts of a process be placed anywhere in memory.

### Q65. What is fragmentation? What is the difference between internal and external fragmentation?

**Answer:** **Fragmentation** is memory that cannot be used efficiently because it is left over in small pieces.

| Internal Fragmentation | External Fragmentation |
|---|---|
| Unused space inside an allocated block | Enough total free memory, but split into non-contiguous holes |
| Block given is larger than the process needs | Holes are too small individually for the process |
| Typical of fixed partitioning and the last page in paging | Typical of dynamic partitioning and segmentation |
| Example: 3 MB process in a 4 MB partition wastes 1 MB | Example: two free 50 MB holes cannot hold an 80 MB process |
| Reduced with smaller or variable-size blocks | Solved by compaction or paging |

**Compaction** moves processes together to merge free holes (costly). **Paging** removes external fragmentation completely, but not internal fragmentation, because the last page of a process may be partly empty.

### Q66. What are the partition allocation strategies? Solve them with a program.

**Answer:** With dynamic partitioning, the OS must choose a free hole for each arriving process:

- **First Fit:** the first hole that is large enough. Fast, because it stops searching early.
- **Best Fit:** the smallest hole that is large enough. Least waste now, but leaves many tiny holes.
- **Worst Fit:** the largest hole. The leftover is big enough to reuse, but large holes get used up.
- **Next Fit:** like First Fit, but continues searching from where the last allocation ended.

With holes of 20, 50 and 80 MB, an 18 MB process goes into 20 MB with First Fit and Best Fit, and into 80 MB with Worst Fit. The program places processes of 212, 417, 112 and 426 KB into holes of 100, 500, 200, 300 and 600 KB. Only Best Fit places all four.

```c
#include <stdio.h>

#define H 5
#define NP 4
int holes[H] = {100, 500, 200, 300, 600};
int proc[NP] = {212, 417, 112, 426};

void allocate(const char *name, int mode) {   /* 0 = first, 1 = best, 2 = worst */
    int h[H];
    for (int i = 0; i < H; i++) h[i] = holes[i];
    printf("%s:\n", name);
    for (int p = 0; p < NP; p++) {
        int k = -1;
        for (int i = 0; i < H; i++) {
            if (h[i] < proc[p]) continue;
            if (k == -1) { k = i; if (mode == 0) break; continue; }
            if (mode == 1 && h[i] < h[k]) k = i;
            if (mode == 2 && h[i] > h[k]) k = i;
        }
        if (k == -1) printf("  %d KB -> not allocated\n", proc[p]);
        else {
            printf("  %d KB -> hole %d (%d KB)\n", proc[p], k + 1, h[k]);
            h[k] -= proc[p];
        }
    }
}

int main() {
    allocate("First Fit", 0);
    allocate("Best Fit", 1);
    allocate("Worst Fit", 2);
    return 0;
}
```

**Output:**

```text
First Fit:
  212 KB -> hole 2 (500 KB)
  417 KB -> hole 5 (600 KB)
  112 KB -> hole 2 (288 KB)
  426 KB -> not allocated
Best Fit:
  212 KB -> hole 4 (300 KB)
  417 KB -> hole 2 (500 KB)
  112 KB -> hole 3 (200 KB)
  426 KB -> hole 5 (600 KB)
Worst Fit:
  212 KB -> hole 5 (600 KB)
  417 KB -> hole 2 (500 KB)
  112 KB -> hole 5 (388 KB)
  426 KB -> not allocated
```

### Q67. What is the buddy system?

**Answer:** The **buddy system** manages memory in blocks whose sizes are powers of 2. To serve a request, the OS repeatedly splits a block into two equal halves ("buddies") until it reaches the smallest block that fits. When both buddies are free again, they are merged. Allocation and merging are fast and external fragmentation is low, but rounding up to a power of 2 causes internal fragmentation. The Linux kernel uses it to allocate physical pages.

**Example:** Total memory 128 KB, a process needs 18 KB: 128 -> 64 + 64 -> one 64 splits into 32 + 32 -> a 32 KB block is allocated, wasting 14 KB.
## 11. Paging, Segmentation and Virtual Memory

### Q68. What is paging?

**Answer:** **Paging** divides a process's logical memory into fixed-size blocks called **pages** and physical memory into blocks of the same size called **frames** (typically 4 KB). Any page can go into any free frame, and a per-process **page table** records which frame holds each page. Paging removes external fragmentation.

**Example:** A 12 KB process with a 4 KB page size has 3 pages, which can be loaded into frames 5, 2 and 7; the page table records this mapping.

### Q69. How is a logical address translated to a physical address in paging?

**Answer:** A logical address is split into a **page number** p = address / page size and an **offset** d = address % page size. The page table gives the frame number f, and **physical address = f x page size + d**.

```c
#include <stdio.h>

int main() {
    int page_size = 1024;                      /* 1 KB pages */
    int page_table[4] = {5, 2, 7, 0};          /* page -> frame */
    int logical[3] = {100, 2148, 3500};

    printf("Logical  Page  Offset  Frame  Physical\n");
    for (int i = 0; i < 3; i++) {
        int p = logical[i] / page_size;
        int d = logical[i] % page_size;
        int f = page_table[p];
        printf("%7d  %4d  %6d  %5d  %8d\n", logical[i], p, d, f, f * page_size + d);
    }
    return 0;
}
```

**Output:**

```text
Logical  Page  Offset  Frame  Physical
    100     0     100      5      5220
   2148     2     100      7      7268
   3500     3     428      0       428
```

### Q70. What is a TLB and how is effective access time calculated?

**Answer:** Because the page table is in RAM, every memory access would need two accesses (page table, then data). The **Translation Lookaside Buffer (TLB)** is a small, fast hardware cache of recent page-to-frame translations. On a **TLB hit** the frame number comes straight from the TLB; on a **miss** the page table is read and the TLB is updated.

**Effective Access Time (EAT) = h x (TLB time + memory time) + (1 - h) x (TLB time + 2 x memory time)**, where h is the TLB hit ratio.

**Example:** TLB 20 ns, memory 100 ns, hit ratio 90%: EAT = 0.9 x 120 + 0.1 x 220 = 108 + 22 = **130 ns**.

### Q71. What does a page table entry contain?

**Answer:** Each entry holds the **frame number** plus control bits:

| Field | Purpose |
|---|---|
| Frame number | Which physical frame holds the page |
| Valid / present bit | Is the page currently in RAM? |
| Protection bits | Read, write, execute permissions |
| Referenced bit | Was the page used recently? Helps page replacement |
| Caching bit | May the page be cached? |
| Dirty / modified bit | Was it written? If so, save it to disk before replacing |

For large address spaces the page table itself becomes huge, so systems use **multilevel (hierarchical) page tables** (x86-64 uses four or five levels), **hashed page tables**, or an **inverted page table** with one entry per physical frame.

### Q72. What is segmentation?

**Answer:** **Segmentation** divides a program into variable-size logical units called **segments**, such as code, data, stack and heap, matching how a programmer sees the program. A logical address is (segment number s, offset d). The **segment table** stores each segment's **base** (starting physical address) and **limit** (length). If d < limit, the physical address is base + d; otherwise the hardware traps with an addressing error. Combining both (segmented paging) gives the benefits of each.

**Example:** Segment 2 has base 4300 and limit 400. Address (2, 53) maps to 4300 + 53 = 4353; address (2, 450) is an error because 450 >= 400.

### Q73. What is the difference between paging and segmentation?

**Answer:** The key differences are:

| Paging | Segmentation |
|---|---|
| Fixed-size pages | Variable-size segments |
| Divided by the OS / hardware | Divided by logical units (code, data, stack) |
| Invisible to the programmer | Visible to the programmer |
| Internal fragmentation (last page) | External fragmentation |
| Uses a page table (frame number) | Uses a segment table (base and limit) |
| Address = (page number, offset) | Address = (segment number, offset) |

### Q74. What is virtual memory?

**Answer:** **Virtual memory** lets a process run even when it does not fit entirely in RAM. Only the parts in use are kept in RAM; the rest stays on disk (swap area or page file) and is brought in when needed. The MMU translates virtual addresses and the OS handles page faults. It is usually implemented with **demand paging**. Programmers get a large address space and more processes fit in memory.

**Example:** Your computer has 4 GB of RAM but your open apps need 8 GB. The OS keeps inactive parts on disk and loads them when used.

### Q75. What is demand paging and what is a page fault?

**Answer:** In **demand paging**, pages are loaded only when they are first accessed. If the page is in RAM it is a **page hit**. If not, a **page fault** occurs:

1. The CPU traps to the OS.
2. The OS checks the reference is valid and finds the page on disk.
3. It loads the page into a free frame (replacing a page if none is free).
4. It updates the page table (valid bit = 1).
5. It restarts the instruction that caused the fault.

A loader that never loads a page before it is needed is called a **lazy swapper**.

### Q76. What is swapping?

**Answer:** **Swapping** moves a whole process from RAM to disk (swap out) and later back (swap in), so other processes can use the memory. It is managed by the **medium-term scheduler**.

**Example:** RAM is 4 GB and processes A and B use 2 GB each. Process C needs 2 GB, so the OS swaps A out and loads C. When C finishes, A is swapped back in.

### Q77. What is thrashing and how is it prevented?

**Answer:** **Thrashing** happens when processes do not have enough frames for the pages they actively use, so they page-fault constantly and the system spends more time swapping pages than executing. CPU utilisation collapses, and the OS may wrongly admit even more processes, making it worse.

**Example:** A computer with 4 GB of RAM runs 100 applications and becomes extremely slow.

**Prevention:**

- Lower the **degree of multiprogramming** (suspend some processes).
- Use the **working-set model**: give each process the pages it used in its recent window.
- Use **page-fault frequency** control: add frames to a process faulting too often, take them from one faulting rarely.
- Add more RAM.

### Q78. What are the page replacement algorithms? Solve FIFO, LRU and Optimal with a program.

**Answer:** When a page fault occurs and no frame is free, the OS chooses a **victim page**. Hit ratio = hits / references; miss ratio = faults / references.

- **FIFO:** replace the page loaded earliest. Simple, but may remove a heavily used page. Suffers from **Belady's anomaly**: more frames can give more faults.
- **LRU (Least Recently Used):** replace the page unused for the longest time. Performs well, no Belady's anomaly, but needs hardware help; real OSs use approximations such as the **clock (second-chance)** algorithm.
- **Optimal (OPT):** replace the page that will not be used for the longest time in the future. Fewest faults possible, but needs future knowledge, so it is only a benchmark.

The program uses the reference string 7 0 1 2 0 3 0 4 2 3 0 3 2 with 3 frames, then shows Belady's anomaly for FIFO.

```c
#include <stdio.h>

int simulate(int ref[], int n, int frames, int algo) {   /* 0 FIFO, 1 LRU, 2 OPT */
    int f[10], last[10], loaded[10], count = 0, faults = 0;
    for (int t = 0; t < n; t++) {
        int hit = -1;
        for (int i = 0; i < count; i++) if (f[i] == ref[t]) hit = i;
        if (hit != -1) { last[hit] = t; continue; }
        faults++;
        if (count < frames) {
            f[count] = ref[t]; last[count] = t; loaded[count] = t; count++;
            continue;
        }
        int v = 0;
        for (int i = 1; i < frames; i++) {
            if (algo == 0 && loaded[i] < loaded[v]) v = i;
            if (algo == 1 && last[i] < last[v]) v = i;
        }
        if (algo == 2) {
            int farthest = -1;
            for (int i = 0; i < frames; i++) {
                int next = n;                      /* never used again */
                for (int k = t + 1; k < n; k++) if (ref[k] == f[i]) { next = k; break; }
                if (next > farthest) { farthest = next; v = i; }
            }
        }
        f[v] = ref[t]; last[v] = t; loaded[v] = t;
    }
    return faults;
}

int main() {
    int ref[] = {7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2};
    int n = sizeof(ref) / sizeof(ref[0]);
    const char *name[] = {"FIFO", "LRU", "Optimal"};

    printf("Reference string length %d, 3 frames\n", n);
    for (int a = 0; a < 3; a++) {
        int faults = simulate(ref, n, 3, a);
        printf("%-8s faults = %d, hits = %d\n", name[a], faults, n - faults);
    }

    int b[] = {1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5};
    printf("\nBelady's anomaly (FIFO, string 1 2 3 4 1 2 5 1 2 3 4 5):\n");
    printf("3 frames: %d faults\n", simulate(b, 12, 3, 0));
    printf("4 frames: %d faults\n", simulate(b, 12, 4, 0));
    return 0;
}
```

**Output:**

```text
Reference string length 13, 3 frames
FIFO     faults = 10, hits = 3
LRU      faults = 9, hits = 4
Optimal  faults = 7, hits = 6

Belady's anomaly (FIFO, string 1 2 3 4 1 2 5 1 2 3 4 5):
3 frames: 9 faults
4 frames: 10 faults
```

## 12. File Management

### Q79. What are a file, a directory and a file system?

**Answer:**

- A **file** is a named collection of related data stored on secondary storage, such as TXT, PDF, JPG, MP3 or DOCX.
- A **directory (folder)** is a container that organises files and subdirectories in a hierarchy, avoids name conflicts and groups related files.
- A **file system** is the method the OS uses to organise, store, find and manage files on a device. It tracks where each file's blocks are, manages free space, controls access and keeps data safe. Examples: NTFS, FAT32, ext4, APFS.

### Q80. What is journaling in a file system?

**Answer:** **Journaling** works like a to-do list for the disk. Before the OS changes file-system structures, it writes a short note of the planned change in a log called the **journal**. If the computer crashes or loses power, the OS reads the journal at the next boot and either completes or undoes unfinished operations, so the file system stays consistent. NTFS, ext4 and APFS are journaling file systems.

### Q81. What are file operations? Show them with system calls.

**Answer:** **File management** creates, opens, reads, writes, renames, copies, moves and deletes files, while hiding the physical details of the storage device.

- **File operations:** create, open, read, write, append, reposition (seek), rename, copy, move, close and delete.
- **Directory operations:** create, open, search, list, rename, move and delete directories.

The program performs file operations directly with Linux system calls.

```c
#include <stdio.h>
#include <fcntl.h>
#include <unistd.h>
#include <string.h>

int main() {
    char buf[64];
    int fd = open("notes.txt", O_CREAT | O_WRONLY | O_TRUNC, 0644);   /* create */
    write(fd, "Operating System Notes\n", 23);                          /* write */
    close(fd);

    fd = open("notes.txt", O_WRONLY | O_APPEND);                       /* append */
    write(fd, "Chapter: File Management\n", 25);
    close(fd);

    fd = open("notes.txt", O_RDONLY);                                  /* read */
    int n = read(fd, buf, sizeof(buf) - 1);
    buf[n] = '\0';
    printf("File contents:\n%s", buf);

    lseek(fd, 10, SEEK_SET);                                           /* seek */
    n = read(fd, buf, 6);
    buf[n] = '\0';
    printf("6 bytes from offset 10: %s\n", buf);
    close(fd);

    rename("notes.txt", "os_notes.txt");                               /* rename */
    printf("Renamed to os_notes.txt\n");
    unlink("os_notes.txt");                                            /* delete */
    printf("File deleted\n");
    return 0;
}
```

**Output:**

```text
File contents:
Operating System Notes
Chapter: File Management
6 bytes from offset 10: System
Renamed to os_notes.txt
File deleted
```

### Q82. What are the file access methods?

**Answer:** There are three main methods:

| Method | How it works | Pros | Cons | Example |
|---|---|---|---|---|
| Sequential | Records read one after another from the start | Simple | Slow to reach the middle | Watching a movie from start to end |
| Direct (random) | Any block read or written directly by its number | Fast for large files and databases | Needs address information | Jumping to minute 10 of a video |
| Indexed sequential | Search an index of pointers, then jump to the block | Fast searching | Index must be updated on every insert or delete | Using a book's index |

### Q83. What are the file allocation methods?

**Answer:** They decide how a file's blocks are placed on disk:

| Method | How it works | Pros | Cons |
|---|---|---|---|
| Contiguous | All blocks adjacent; directory stores start block and length | Very fast sequential and direct access | External fragmentation; hard to grow a file |
| Linked | Each block points to the next; directory stores first (and last) block | No external fragmentation; files grow easily | No direct access; one bad pointer loses the rest (FAT keeps links in a table) |
| Indexed | An index block lists all block addresses | Direct access; no external fragmentation | Index block overhead; file lost if it is damaged (Unix inodes use a multilevel form) |

### Q84. What is a File Control Block (FCB) and an inode?

**Answer:** A **File Control Block (FCB)** holds a file's metadata (everything except its contents): name, size, type, permissions, owner, timestamps and the location of its data blocks.

An **inode (index node)** is the FCB of Linux and Unix file systems. Every file has a unique inode number. The inode stores size, owner and group IDs, permissions, timestamps (access, modify, change), link count and pointers to data blocks, but **not the file name**; the directory maps each name to its inode number. That is why one file can have several names (**hard links**).

### Q85. What is the difference between a hard link and a soft link?

**Answer:** Both give a file another name, in different ways:

| Hard Link | Soft (Symbolic) Link |
|---|---|
| Another directory entry pointing to the same inode | A separate file that stores the path of the target |
| Same inode number as the original | Has its own inode number |
| Still works if the original name is deleted | Breaks (dangling) if the target is deleted |
| Cannot cross file systems or link directories | Can cross file systems and link directories |
| Created with ln file link | Created with ln -s file link |

### Q86. What are the methods of file sharing?

**Answer:**

- **SMB (Server Message Block):** shares files, folders and printers on a Windows LAN.
- **NFS (Network File System):** lets Linux and Unix systems use files on a remote server as if they were local.
- **FTP / SFTP:** uploads and downloads files over a network; SFTP encrypts the transfer.
- **Cloud sharing:** Google Drive, OneDrive and Dropbox store, sync and share files from anywhere.

### Q87. What is record blocking?

**Answer:** Disks store data in fixed-size blocks (such as 512 bytes or 4 KB), while records may vary in size. **Record blocking** decides how records are packed into blocks:

| Method | How it works | Wasted space |
|---|---|---|
| Fixed blocking | All records the same size; a whole number fit in each block | Some at the end of each block |
| Variable-length spanned | Records vary; a record that does not fit is split across two blocks | None |
| Variable-length unspanned | Records vary but are never split; the rest of the block is left empty | Yes |

## 13. I/O Management

### Q88. What is I/O management?

**Answer:** I/O management is the OS's job of controlling input and output devices so data moves between them and memory quickly and correctly. **Device drivers** hide each device's details behind a common interface.

### Q89. What are the I/O techniques?

**Answer:** There are three techniques:

| Technique | How it works | CPU involvement | Example |
|---|---|---|---|
| Programmed I/O | CPU repeatedly polls the device until it is ready | Very high (busy waiting) | CPU keeps checking the keyboard |
| Interrupt-driven I/O | CPU starts I/O and continues; device sends an interrupt when ready | Medium (one interrupt per transfer) | Mouse click interrupts the CPU |
| DMA (Direct Memory Access) | DMA controller moves whole blocks between device and memory | Low (one interrupt per block) | Copying a 2 GB video into RAM |

### Q90. What is spooling?

**Answer:** **Spooling** (Simultaneous Peripheral Operations On-Line) stores data for a slow device in a queue on disk or in memory, and the device processes the queue one job at a time. Programs can carry on without waiting. In printer spooling, users send print jobs into a queue and the printer prints them in turn.

### Q91. What is I/O buffering and what are its types?

**Answer:** A **buffer** is an area of main memory that temporarily holds data moving between a device and a process. Buffering evens out speed differences between the device and the CPU.

| Type | How it works | Example |
|---|---|---|
| Single buffer | One buffer; while the process uses it, the device waits | Keystrokes collect and are passed to the editor |
| Double buffer | Two buffers; the device fills one while the process uses the other, then they swap | CPU processes buffer 1 while the disk fills buffer 2 |
| Circular buffer | More than two buffers in a ring; after the last, filling continues at the first | Audio and video streaming |

### Q92. What is the difference between buffering, caching and spooling?

**Answer:** They are related but solve different problems:

| Buffering | Caching | Spooling |
|---|---|---|
| Holds data temporarily during a transfer | Keeps a copy of frequently used data for faster access | Queues whole jobs for a slow device |
| Matches speed between producer and consumer | Avoids repeated slow access | Lets programs continue while the device works |
| Example: video buffer | Example: CPU cache, browser cache | Example: print queue |

## 14. Disk Structure and Disk Scheduling

### Q93. What is the structure of a hard disk?

**Answer:**

- **Platters:** circular disks coated with magnetic material; each has two surfaces, so 4 platters give 8 recording surfaces.
- **Tracks:** concentric rings on each surface where data is stored.
- **Sectors:** divisions of a track; the smallest physical unit of storage (typically 512 bytes or 4 KB).
- **Cylinder:** the set of tracks at the same position on every surface, reachable without moving the arm.
- **Spindle:** the shaft that spins all platters together (commonly 5,400 to 7,200 RPM).
- **Read/write heads and arm:** one head per surface, mounted on an arm that moves across the tracks.

**Disk capacity = surfaces x tracks per surface x sectors per track x bytes per sector.**

### Q94. What is disk access time?

**Answer:** **Disk access time = seek time + rotational latency + transfer time.**

- **Seek time:** moving the arm to the right track (usually the largest part).
- **Rotational latency:** waiting for the sector to rotate under the head (on average half a rotation).
- **Transfer time:** reading or writing the data.

Disk scheduling tries to reduce total head movement. SSDs have no moving parts, so seek-based scheduling matters much less for them.

### Q95. What are the disk scheduling algorithms? Solve all of them with a program.

**Answer:** **Disk scheduling** decides the order in which pending disk requests are served, to reduce seek time and improve throughput. Example: tracks 0 to 199, head at **50**, requests **100, 180, 40, 150, 90, 15, 190**. SCAN, C-SCAN, LOOK and C-LOOK start by moving towards higher tracks.

- **FCFS:** serve requests in arrival order. Fair, but the head swings back and forth.
- **SSTF (Shortest Seek Time First):** always serve the nearest request. Less movement, but far requests can starve.
- **SCAN (elevator):** move in one direction to the end of the disk serving requests, then reverse.
- **C-SCAN:** serve only while moving up; at the end jump back to track 0 without serving, then continue. More uniform waiting.
- **LOOK:** like SCAN, but turn around at the last request instead of the disk edge.
- **C-LOOK:** like C-SCAN, but go only to the last request, then jump to the lowest pending request.

```c
#include <stdio.h>
#include <stdlib.h>

#define N 7
int req[N] = {100, 180, 40, 150, 90, 15, 190};
int head = 50, max_track = 199;

int cmp(const void *a, const void *b) { return *(int*)a - *(int*)b; }

int fcfs(void) {
    int t = 0, h = head;
    for (int i = 0; i < N; i++) { t += abs(req[i] - h); h = req[i]; }
    return t;
}

int sstf(void) {
    int done[N] = {0}, t = 0, h = head;
    for (int c = 0; c < N; c++) {
        int k = -1;
        for (int i = 0; i < N; i++)
            if (!done[i] && (k == -1 || abs(req[i] - h) < abs(req[k] - h))) k = i;
        t += abs(req[k] - h); h = req[k]; done[k] = 1;
    }
    return t;
}

int main() {
    int s[N];
    for (int i = 0; i < N; i++) s[i] = req[i];
    qsort(s, N, sizeof(int), cmp);
    int lowest = s[0], highest = s[N - 1], below_max = 0;
    for (int i = 0; i < N; i++) if (s[i] < head) below_max = s[i];

    int scan   = (max_track - head) + (max_track - lowest);
    int cscan  = (max_track - head) + max_track + below_max;
    int look   = (highest - head) + (highest - lowest);
    int clook  = (highest - head) + (highest - lowest) + (below_max - lowest);

    printf("Head = %d, requests = 100 180 40 150 90 15 190\n", head);
    printf("FCFS   total head movement = %d\n", fcfs());
    printf("SSTF   total head movement = %d\n", sstf());
    printf("SCAN   total head movement = %d\n", scan);
    printf("C-SCAN total head movement = %d\n", cscan);
    printf("LOOK   total head movement = %d\n", look);
    printf("C-LOOK total head movement = %d\n", clook);
    return 0;
}
```

**Output:**

```text
Head = 50, requests = 100 180 40 150 90 15 190
FCFS   total head movement = 690
SSTF   total head movement = 210
SCAN   total head movement = 333
C-SCAN total head movement = 388
LOOK   total head movement = 315
C-LOOK total head movement = 340
```

**Working for each algorithm:**

| Algorithm | Order served | Calculation | Total |
|---|---|---|---|
| FCFS | 50, 100, 180, 40, 150, 90, 15, 190 | 50 + 80 + 140 + 110 + 60 + 75 + 175 | 690 |
| SSTF | 50, 40, 15, 90, 100, 150, 180, 190 | 10 + 25 + 75 + 10 + 50 + 30 + 10 | 210 |
| SCAN | 50, 90, 100, 150, 180, 190, 199, 40, 15 | (199 - 50) + (199 - 15) | 333 |
| C-SCAN | 50, 90 ... 190, 199, jump to 0, 15, 40 | (199 - 50) + 199 + 40 | 388 |
| LOOK | 50, 90, 100, 150, 180, 190, 40, 15 | (190 - 50) + (190 - 15) | 315 |
| C-LOOK | 50, 90 ... 190, jump to 15, 40 | (190 - 50) + (190 - 15) + (40 - 15) | 340 |

Some textbooks leave out the return jump in C-SCAN and C-LOOK, giving 189 and 165. Here the jump is counted.

## 15. Kernel, System Calls and Booting

### Q96. What is a kernel?

**Answer:** The **kernel** is the core of the operating system. It is loaded into RAM during booting and stays there until shutdown. It manages the CPU, memory, files and devices, runs in kernel mode with full privileges, and offers its services to applications through **system calls**.

**Example:** When you save a file, the application cannot write to the disk itself. It makes a system call; the kernel performs the write and returns the result.

### Q97. What is the difference between user mode and kernel mode?

**Answer:** Applications run in **user mode**. When one needs an OS service, it makes a system call, which triggers a **trap**: the CPU switches to **kernel mode**, the kernel does the work, and control returns to user mode. A **mode bit** in the CPU records the current mode (0 = kernel, 1 = user).

| User Mode | Kernel Mode |
|---|---|
| Mode bit = 1 | Mode bit = 0 |
| Limited privileges | Full access to hardware and memory |
| Cannot run privileged instructions | Can run every instruction |
| A crash affects only that program | A crash can bring down the whole system |
| Example: browser, text editor | Example: device drivers, scheduler, memory manager |

### Q98. What are the types of kernels?

**Answer:** The main kernel designs are:

| Kernel | Design | Pros | Cons | Examples |
|---|---|---|---|---|
| Monolithic | All OS services run together in kernel space | Fast; services call each other directly | A bug anywhere can crash the OS | Linux, Unix |
| Microkernel | Only IPC, scheduling and basic memory management in the kernel; the rest in user space | Reliable, secure, easy to extend | Slower (IPC and mode switches) | QNX, Minix |
| Hybrid | Performance-critical services in the kernel, some in user space | Balance of speed and reliability | Complex | Windows NT, macOS (XNU) |
| Modular | Monolithic kernel that loads and unloads modules at run time | Add drivers without reboot | Modules still run in kernel space | Linux loadable kernel modules |
| Exokernel | Only protects and allocates hardware; libraries manage resources | Maximum control and speed for apps | Hard to program | Research systems |

### Q99. What is a system call and what are its types?

**Answer:** A **system call** is the programmatic way an application asks the kernel for a service, such as file access, memory allocation, process creation or device I/O. The CPU switches to kernel mode, the kernel does the work, and the result returns to the application.

**Example:** In C, `fopen()` internally calls the `open()` system call, `printf()` ends in `write()`, and a shell runs a command with `fork()` followed by `exec()`.

| Type | Purpose | Linux examples | Windows examples |
|---|---|---|---|
| Process control | Create, end, wait for processes | fork(), exec(), exit(), wait() | CreateProcess(), ExitProcess() |
| File management | Create, open, read, write, close files | open(), read(), write(), close() | CreateFile(), ReadFile(), WriteFile() |
| Device management | Request and control devices | ioctl(), read(), write() | DeviceIoControl() |
| Information maintenance | Get or set system and process data | getpid(), alarm(), sleep() | GetCurrentProcessId() |
| Communication | Create channels, send and receive data | pipe(), shmget(), socket() | CreatePipe(), CreateFileMapping() |
| Protection | Set permissions and ownership | chmod(), chown(), umask() | SetFileSecurity() |

### Q100. What is booting? Explain the steps.

**Answer:** **Booting** is the process of initialising the hardware and loading the OS kernel from secondary storage into RAM so the computer is ready to use.

1. **Power on:** the CPU starts executing firmware stored in ROM/flash.
2. **Firmware (BIOS or UEFI):** takes control. Most PCs made since about 2012 use UEFI.
3. **POST (Power-On Self-Test):** checks RAM, CPU, keyboard, storage and other hardware. If a vital part fails, booting stops (often with beep codes).
4. **Find the boot device:** legacy BIOS reads the **MBR** (first sector of the disk); UEFI reads the **EFI System Partition** on a **GPT** disk.
5. **Bootloader:** loads GRUB (Linux) or Windows Boot Manager.
6. **Kernel:** the bootloader loads the kernel (and an initial RAM disk) into memory and hands control to it.
7. **Init:** the kernel initialises drivers and memory, mounts the root file system and starts the first user process (systemd or init on Linux), which starts services and the login screen.

### Q101. What is the difference between BIOS and UEFI?

**Answer:** UEFI is the modern replacement for BIOS:

| BIOS | UEFI |
|---|---|
| Legacy firmware (since the 1980s) | Modern firmware (most PCs since about 2012) |
| Uses MBR partitioning: up to 2 TB disks, 4 primary partitions | Uses GPT: disks over 2 TB, up to 128 partitions |
| 16-bit mode, text interface | 32/64-bit mode, graphical interface with mouse |
| Slower boot | Faster boot |
| No Secure Boot | Supports Secure Boot |

### Q102. What is the difference between a cold boot and a warm boot?

**Answer:** **Cold (hard) boot:** starting the computer from a completely powered-off state; full POST runs. **Warm (soft) boot:** restarting a computer that is already on, using the Restart option. On old DOS-era PCs Ctrl + Alt + Del restarted the machine; on modern Windows it opens the security screen instead.

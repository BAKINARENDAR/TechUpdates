# SQL Interview Questions and Answers

All queries use MySQL 8 syntax. Sample tables are shown where they are first used.

## 1. SQL Basics and Command Types

### Q1. What is SQL?

**Answer:** SQL (Structured Query Language) is the standard language for defining, querying and changing data in relational databases. It is **declarative**: you say *what* you want and the database works out *how* to get it. SQL keywords are not case-sensitive, but writing them in capitals makes queries easier to read.

### Q2. What are the types of SQL commands?

**Answer:** SQL commands are grouped into five categories:

| Category | Full form | Commands | Purpose |
|---|---|---|---|
| DDL | Data Definition Language | CREATE, ALTER, DROP, TRUNCATE, RENAME | Define and change structure |
| DML | Data Manipulation Language | INSERT, UPDATE, DELETE | Change the rows |
| DQL | Data Query Language | SELECT | Read data |
| DCL | Data Control Language | GRANT, REVOKE | Give or take away permissions |
| TCL | Transaction Control Language | COMMIT, ROLLBACK, SAVEPOINT | Manage transactions |

### Q3. What are the common MySQL data types?

**Answer:** The most used MySQL data types are:

| Type | Stores | Example |
|---|---|---|
| INT / BIGINT | Whole numbers (4 / 8 bytes) | RollNo INT |
| DECIMAL(p,s) | Exact decimals: p total digits, s after the point | Salary DECIMAL(10,2) |
| FLOAT / DOUBLE | Approximate decimals | Temperature FLOAT |
| CHAR(n) | Fixed-length text, padded to n | Gender CHAR(1) |
| VARCHAR(n) | Variable-length text up to n characters | Name VARCHAR(50) |
| TEXT | Long text | Description TEXT |
| DATE / DATETIME / TIMESTAMP | Dates and times | JoinDate DATE |
| BOOLEAN | Alias of TINYINT(1): 0 or 1 | IsActive BOOLEAN |
| ENUM | One value from a fixed list | Branch ENUM('CSE','ECE','IT') |

### Q4. Which sample table is used in most examples?

**Answer:** Most examples use this **Student** table:

```sql
SELECT * FROM Student;
```

**Output:**

| RollNo | Name | Branch | CGPA | Scholarship |
|---|---|---|---|---|
| 101 | Amit | CSE | 8.9 | 5000 |
| 102 | Neha | IT | 9.1 | 6000 |
| 103 | Rohan | CSE | 8.5 | 4000 |
| 104 | Kavya | ECE | 9.2 | 5500 |
| 105 | Rahul | IT | 8.7 | 4500 |

## 2. DDL: Creating and Changing Tables

### Q5. How do you create a table in SQL?

**Answer:** `CREATE TABLE` defines a new table: its columns, their data types and constraints.

```sql
-- Create a table (DDL)
CREATE TABLE Student (
    RollNo  INT          PRIMARY KEY,
    Name    VARCHAR(50)  NOT NULL,
    Branch  VARCHAR(10)
);

INSERT INTO Student VALUES (101, 'Amit', 'CSE'),
                           (102, 'Neha', 'IT'),
                           (103, 'Rohan', 'ECE');
SELECT * FROM Student;
```

**Output:**

| RollNo | Name | Branch |
|---|---|---|
| 101 | Amit | CSE |
| 102 | Neha | IT |
| 103 | Rohan | ECE |

### Q6. How do you add a column to an existing table?

**Answer:** `ALTER TABLE ... ADD` adds a new column. Existing rows get NULL (or the DEFAULT) in it.

```sql
ALTER TABLE Student ADD CGPA DECIMAL(3,1);
UPDATE Student SET CGPA = 8.9 WHERE RollNo = 101;
UPDATE Student SET CGPA = 9.1 WHERE RollNo = 102;
SELECT * FROM Student;
```

**Output:**

| RollNo | Name | Branch | CGPA |
|---|---|---|---|
| 101 | Amit | CSE | 8.9 |
| 102 | Neha | IT | 9.1 |
| 103 | Rohan | ECE | NULL |

### Q7. How do you modify, rename or drop a column?

**Answer:**

- `MODIFY` changes a column's type or constraints (MySQL).
- `RENAME COLUMN` changes its name (MySQL 8).
- `DROP COLUMN` removes it.
- `RENAME TABLE` renames the whole table.

```sql
ALTER TABLE Student MODIFY Branch VARCHAR(20);          -- change data type
ALTER TABLE Student RENAME COLUMN Branch TO Dept;       -- rename column
ALTER TABLE Student DROP COLUMN CGPA;                   -- remove column
RENAME TABLE Student TO Learners;                       -- rename table
SELECT * FROM Learners;
```

**Output:**

| RollNo | Name | Dept |
|---|---|---|
| 101 | Amit | CSE |
| 102 | Neha | IT |
| 103 | Rohan | ECE |

### Q8. What do TRUNCATE and DROP do?

**Answer:** `TRUNCATE` removes every row but keeps the table structure. `DROP` removes the table itself, so a later SELECT on it fails.

```sql
TRUNCATE TABLE Student;
SELECT COUNT(*) AS RowsLeft FROM Student;

DROP TABLE Student;
SELECT * FROM Student;     -- fails: table no longer exists
```

**Output:**

| RowsLeft |
|---|
| 0 |

```text
ERROR 1146 (42S02): Table 'college.Student' doesn't exist
```

## 3. Constraints

### Q9. What are constraints in SQL?

**Answer:** Constraints are rules the database enforces on every insert and update. They can be written next to a column (**column-level**) or after all columns (**table-level**, needed when a constraint covers several columns, such as a composite primary key).

| Constraint | Column-level syntax | Effect |
|---|---|---|
| NOT NULL | Name VARCHAR(50) NOT NULL | Value is required |
| UNIQUE | Email VARCHAR(80) UNIQUE | No duplicate non-NULL values |
| PRIMARY KEY | RollNo INT PRIMARY KEY | UNIQUE + NOT NULL, one per table |
| FOREIGN KEY | FOREIGN KEY (DeptID) REFERENCES Department(DeptID) | Value must exist in the parent table |
| CHECK | Age INT CHECK (Age >= 18) | Row must satisfy the condition (enforced from MySQL 8.0.16) |
| DEFAULT | Country VARCHAR(30) DEFAULT 'India' | Value used when none is given |
| AUTO_INCREMENT | ID INT AUTO_INCREMENT PRIMARY KEY | Next number generated automatically (MySQL) |

### Q10. How do you apply all constraints while creating a table?

**Answer:** Here every constraint is used once. Country is not given in the INSERT, so the DEFAULT 'India' is filled in.

```sql
CREATE TABLE Department (
    DeptID    INT PRIMARY KEY,
    DeptName  VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE Student (
    RollNo   INT          PRIMARY KEY,              -- unique + not null
    Name     VARCHAR(50)  NOT NULL,                 -- mandatory
    Email    VARCHAR(80)  UNIQUE,                   -- no duplicates
    Age      INT          CHECK (Age >= 18),        -- rule on values
    Country  VARCHAR(30)  DEFAULT 'India',          -- used if omitted
    DeptID   INT,
    FOREIGN KEY (DeptID) REFERENCES Department(DeptID)
);

INSERT INTO Department VALUES (1, 'CSE'), (2, 'ECE');
INSERT INTO Student (RollNo, Name, Email, Age, DeptID)
VALUES (101, 'Narendar', 'naren@mail.com', 20, 1);
SELECT * FROM Student;
```

**Output:**

| RollNo | Name | Email | Age | Country | DeptID |
|---|---|---|---|---|---|
| 101 | Narendar | naren@mail.com | 20 | India | 1 |

### Q11. What happens when an INSERT breaks a constraint?

**Answer:** The database rejects the row with an error. Each INSERT below breaks exactly one constraint:

```sql
INSERT INTO Student VALUES (101,'Rahul','r@mail.com',19,'India',1);      -- PRIMARY KEY
INSERT INTO Student VALUES (102, NULL,'x@mail.com',19,'India',1);        -- NOT NULL
INSERT INTO Student VALUES (103,'Neha','naren@mail.com',21,'India',2);   -- UNIQUE
INSERT INTO Student VALUES (104,'Kavya','k@mail.com',15,'India',2);      -- CHECK
INSERT INTO Student VALUES (105,'Rohan','ro@mail.com',22,'India',9);     -- FOREIGN KEY
```

**Output:**

```text
ERROR 1062 (23000): Duplicate entry '101' for key 'Student.PRIMARY'
ERROR 1048 (23000): Column 'Name' cannot be null
ERROR 1062 (23000): Duplicate entry 'naren@mail.com' for key 'Student.Email'
ERROR 3819 (HY000): Check constraint 'student_chk_1' is violated.
ERROR 1452 (23000): Cannot add or update a child row: a foreign key constraint fails
```

### Q12. How do you add or remove constraints on an existing table?

**Answer:** Use `ALTER TABLE`. In MySQL a UNIQUE constraint is stored as an index, so it is dropped with `DROP INDEX`. These statements change only the table definition, so there is no output.

```sql
ALTER TABLE Student ADD CONSTRAINT uq_email UNIQUE (Email);
ALTER TABLE Student ADD CONSTRAINT chk_age CHECK (Age >= 18);
ALTER TABLE Student MODIFY Name VARCHAR(50) NOT NULL;
ALTER TABLE Student ALTER Country SET DEFAULT 'India';
ALTER TABLE Student DROP CHECK chk_age;
ALTER TABLE Student DROP INDEX uq_email;     -- a UNIQUE constraint is an index
```

### Q13. What are the foreign key actions (ON DELETE / ON UPDATE)?

**Answer:** They decide what happens to child rows when the parent row is deleted or its key is updated:

```sql
CREATE TABLE Enrollment (
    ID      INT PRIMARY KEY,
    RollNo  INT,
    FOREIGN KEY (RollNo) REFERENCES Student(RollNo)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);
```

| Action | What happens to child rows |
|---|---|
| RESTRICT / NO ACTION (default) | The change is rejected while child rows exist |
| CASCADE | Child rows are deleted or updated too |
| SET NULL | Child foreign key is set to NULL |
| SET DEFAULT | Child foreign key gets its default (not supported by InnoDB) |

## 4. DML: INSERT, UPDATE and DELETE

### Q14. How do you insert rows into a table?

**Answer:** `INSERT INTO` adds rows. Listing the column names is safer than relying on column order.

```sql
INSERT INTO Student (RollNo, Name, Branch, CGPA, Scholarship)
VALUES (106, 'Simran', 'ECE', 8.6, 4800);
SELECT * FROM Student;
```

**Output:**

| RollNo | Name | Branch | CGPA | Scholarship |
|---|---|---|---|---|
| 101 | Amit | CSE | 8.9 | 5000 |
| 102 | Neha | IT | 9.1 | 6000 |
| 103 | Rohan | CSE | 8.5 | 4000 |
| 104 | Kavya | ECE | 9.2 | 5500 |
| 105 | Rahul | IT | 8.7 | 4500 |
| 106 | Simran | ECE | 8.6 | 4800 |

### Q15. How do you update rows?

**Answer:** `UPDATE ... SET ... WHERE` changes existing rows. Always check the WHERE clause: without it, **every** row is changed. (MySQL Workbench's safe-update mode blocks that by default.)

```sql
UPDATE Student
SET Scholarship = Scholarship + 1000
WHERE Branch = 'IT';
SELECT * FROM Student;
```

**Output:**

| RollNo | Name | Branch | CGPA | Scholarship |
|---|---|---|---|---|
| 101 | Amit | CSE | 8.9 | 5000 |
| 102 | Neha | IT | 9.1 | 7000 |
| 103 | Rohan | CSE | 8.5 | 4000 |
| 104 | Kavya | ECE | 9.2 | 5500 |
| 105 | Rahul | IT | 8.7 | 5500 |

### Q16. How do you delete rows?

**Answer:** `DELETE FROM ... WHERE` removes the matching rows. Without WHERE it removes all rows.

```sql
DELETE FROM Student
WHERE CGPA < 8.6;
SELECT * FROM Student;
```

**Output:**

| RollNo | Name | Branch | CGPA | Scholarship |
|---|---|---|---|---|
| 101 | Amit | CSE | 8.9 | 5000 |
| 102 | Neha | IT | 9.1 | 6000 |
| 104 | Kavya | ECE | 9.2 | 5500 |
| 105 | Rahul | IT | 8.7 | 4500 |

## 5. DCL: GRANT and REVOKE

### Q17. What are GRANT and REVOKE?

**Answer:** `GRANT` gives a user permissions and `REVOKE` takes them away. Give each user only the permissions they need (the **principle of least privilege**). This needs a MySQL server with user accounts, so there is no output.

```sql
CREATE USER 'faculty'@'localhost' IDENTIFIED BY 'StrongPass@123';

GRANT SELECT, INSERT ON college.Student TO 'faculty'@'localhost';
SHOW GRANTS FOR 'faculty'@'localhost';

REVOKE INSERT ON college.Student FROM 'faculty'@'localhost';
GRANT ALL PRIVILEGES ON college.* TO 'admin'@'localhost';
```

## 6. TCL: COMMIT, ROLLBACK and SAVEPOINT

### Q18. What are TCL commands?

**Answer:** MySQL runs in **autocommit** mode: each statement is committed as soon as it finishes. `START TRANSACTION` groups statements so they succeed or fail together.

| Command | Effect |
|---|---|
| START TRANSACTION / BEGIN | Starts a transaction (turns off autocommit until it ends) |
| COMMIT | Makes every change in the transaction permanent |
| ROLLBACK | Undoes every change since the transaction started |
| SAVEPOINT name | Marks a point inside the transaction |
| ROLLBACK TO name | Undoes changes made after that savepoint only |
| RELEASE SAVEPOINT name | Removes the savepoint |

### Q19. How does COMMIT work? (Money transfer example)

**Answer:** Account A has 5000 and B has 3000. Transfer 1000 from A to B: both updates run inside one transaction and COMMIT makes them permanent. A ends with 4000, B with 4000, and the total is still 8000.

```sql
SELECT * FROM Accounts;      -- before

START TRANSACTION;
UPDATE Accounts SET Balance = Balance - 1000 WHERE AccID = 'A';
UPDATE Accounts SET Balance = Balance + 1000 WHERE AccID = 'B';
COMMIT;

SELECT * FROM Accounts;      -- after
```

**Output:**

| AccID | Balance |
|---|---|
| A | 5000 |
| B | 3000 |

| AccID | Balance |
|---|---|
| A | 4000 |
| B | 4000 |

The first result is before the transfer, the second after COMMIT.

### Q20. How does ROLLBACK work?

**Answer:** Here the debit runs, then something goes wrong before the credit. ROLLBACK undoes the debit, so both balances return to their starting values. The first result shows the state inside the transaction, the second after the rollback.

```sql
START TRANSACTION;
UPDATE Accounts SET Balance = Balance - 1000 WHERE AccID = 'A';
SELECT * FROM Accounts;      -- inside the transaction

ROLLBACK;
SELECT * FROM Accounts;      -- after rollback
```

**Output:**

| AccID | Balance |
|---|---|
| A | 4000 |
| B | 3000 |

| AccID | Balance |
|---|---|
| A | 5000 |
| B | 3000 |

### Q21. How does SAVEPOINT work?

**Answer:** A savepoint lets you undo part of a transaction. Below, the INSERT is kept while the UPDATE and DELETE after the savepoint are rolled back.

```sql
START TRANSACTION;
INSERT INTO Accounts VALUES ('C', 2000);
SAVEPOINT after_insert;

UPDATE Accounts SET Balance = 0 WHERE AccID = 'A';
DELETE FROM Accounts WHERE AccID = 'B';

ROLLBACK TO after_insert;    -- undo only the UPDATE and DELETE
COMMIT;                      -- the INSERT is kept

SELECT * FROM Accounts;
```

**Output:**

| AccID | Balance |
|---|---|
| A | 5000 |
| B | 3000 |
| C | 2000 |

### Q22. Can DDL statements be rolled back in MySQL?

**Answer:** No. DDL statements (CREATE, ALTER, DROP, TRUNCATE) cause an **implicit commit** in MySQL, so they cannot be rolled back, even inside a transaction. PostgreSQL and SQL Server can roll back most DDL.

## 7. Querying Data: SELECT

### Q23. How do you select columns and use aliases?

**Answer:** `SELECT` chooses columns; `AS` gives a column or table a temporary name (alias).

```sql
SELECT Name, CGPA AS Grade_Point, Scholarship * 12 AS Yearly_Scholarship
FROM Student;
```

**Output:**

| Name | Grade_Point | Yearly_Scholarship |
|---|---|---|
| Amit | 8.9 | 60000 |
| Neha | 9.1 | 72000 |
| Rohan | 8.5 | 48000 |
| Kavya | 9.2 | 66000 |
| Rahul | 8.7 | 54000 |

### Q24. What does DISTINCT do?

**Answer:** `DISTINCT` removes duplicate rows from the result.

```sql
SELECT DISTINCT Branch
FROM Student;
```

**Output:**

| Branch |
|---|
| CSE |
| IT |
| ECE |

### Q25. What does the WHERE clause do?

**Answer:** `WHERE` keeps only the rows that satisfy a condition.

```sql
SELECT *
FROM Student
WHERE CGPA > 9.0;
```

**Output:**

| RollNo | Name | Branch | CGPA | Scholarship |
|---|---|---|---|---|
| 102 | Neha | IT | 9.1 | 6000 |
| 104 | Kavya | ECE | 9.2 | 5500 |

### Q26. Which operators can be used in WHERE?

**Answer:** The common operators are:

| Operator | Meaning | Example |
|---|---|---|
| =, <>, !=, <, >, <=, >= | Comparison | CGPA >= 9.0 |
| AND, OR, NOT | Combine conditions | Branch = 'CSE' AND CGPA > 8.5 |
| BETWEEN a AND b | Inclusive range | CGPA BETWEEN 8.5 AND 9.0 |
| IN (...) | Matches any value in a list | Branch IN ('CSE', 'IT') |
| LIKE | % = any characters, _ = exactly one character | Name LIKE 'R%' |
| IS NULL / IS NOT NULL | Test for missing values | DeptID IS NULL |

### Q27. Show examples of BETWEEN, IN and LIKE.

**Answer:** Each query returns its own result, in order:

```sql
SELECT Name, CGPA FROM Student WHERE CGPA BETWEEN 8.5 AND 9.0;

SELECT Name, Branch FROM Student WHERE Branch IN ('CSE', 'ECE');

SELECT Name FROM Student WHERE Name LIKE 'R%';      -- names starting with R
```

**Output:**

| Name | CGPA |
|---|---|
| Amit | 8.9 |
| Rohan | 8.5 |
| Rahul | 8.7 |

| Name | Branch |
|---|---|
| Amit | CSE |
| Rohan | CSE |
| Kavya | ECE |

| Name |
|---|
| Rohan |
| Rahul |

### Q28. How does ORDER BY work?

**Answer:** `ORDER BY` sorts the result (ASC by default, DESC for descending). Several columns break ties in order.

```sql
SELECT *
FROM Student
ORDER BY CGPA DESC;

SELECT Name, Branch, CGPA
FROM Student
ORDER BY Branch, CGPA DESC;     -- sort by Branch, then CGPA
```

**Output:**

| RollNo | Name | Branch | CGPA | Scholarship |
|---|---|---|---|---|
| 104 | Kavya | ECE | 9.2 | 5500 |
| 102 | Neha | IT | 9.1 | 6000 |
| 101 | Amit | CSE | 8.9 | 5000 |
| 105 | Rahul | IT | 8.7 | 4500 |
| 103 | Rohan | CSE | 8.5 | 4000 |

| Name | Branch | CGPA |
|---|---|---|
| Amit | CSE | 8.9 |
| Rohan | CSE | 8.5 |
| Kavya | ECE | 9.2 |
| Neha | IT | 9.1 |
| Rahul | IT | 8.7 |

### Q29. How do LIMIT and OFFSET work (pagination)?

**Answer:** `LIMIT n` returns only the first n rows, and `LIMIT n OFFSET m` skips m rows first, which is how pagination works. SQL Server uses `TOP n` and standard SQL uses `FETCH FIRST n ROWS ONLY`.

```sql
-- Top 3 students
SELECT Name, CGPA
FROM Student
ORDER BY CGPA DESC
LIMIT 3;

-- Skip the first 3, return the next 2 (pagination)
SELECT Name, CGPA FROM Student ORDER BY CGPA DESC LIMIT 2 OFFSET 3;
```

**Output:**

| Name | CGPA |
|---|---|
| Kavya | 9.2 |
| Neha | 9.1 |
| Amit | 8.9 |

| Name | CGPA |
|---|---|
| Rahul | 8.7 |
| Rohan | 8.5 |

## 8. Aggregates, GROUP BY and HAVING

### Q30. What are aggregate functions?

**Answer:** Aggregate functions summarise many rows into one value.

| Function | Returns | NULL handling |
|---|---|---|
| COUNT(*) | Number of rows | Counts every row |
| COUNT(col) | Number of non-NULL values | Ignores NULLs |
| SUM(col) | Total | Ignores NULLs |
| AVG(col) | Average | Ignores NULLs (divides by non-NULL count) |
| MIN(col) / MAX(col) | Smallest / largest value | Ignores NULLs |

### Q31. Use aggregate functions on the Student table.

**Answer:** For the Student table: 5 students, total scholarship 25,000, average CGPA 8.88 (44.4 / 5), lowest 8.5 and highest 9.2.

```sql
SELECT COUNT(*)            AS Total_Students,
       SUM(Scholarship)    AS Total_Scholarship,
       ROUND(AVG(CGPA), 2) AS Avg_CGPA,
       MIN(CGPA)           AS Lowest,
       MAX(CGPA)           AS Highest
FROM Student;
```

**Output:**

| Total_Students | Total_Scholarship | Avg_CGPA | Lowest | Highest |
|---|---|---|---|---|
| 5 | 25000 | 8.88 | 8.5 | 9.2 |

### Q32. What does GROUP BY do?

**Answer:** GROUP BY forms groups of rows with the same value and computes aggregates per group. Every selected column must either be in the GROUP BY or be inside an aggregate (MySQL's `ONLY_FULL_GROUP_BY` mode enforces this).

```sql
SELECT Branch,
       COUNT(*)            AS Students,
       ROUND(AVG(CGPA), 2) AS Avg_CGPA,
       SUM(Scholarship)    AS Total_Scholarship
FROM Student
GROUP BY Branch
ORDER BY Branch;
```

**Output:**

| Branch | Students | Avg_CGPA | Total_Scholarship |
|---|---|---|---|
| CSE | 2 | 8.7 | 9000 |
| ECE | 1 | 9.2 | 5500 |
| IT | 2 | 8.9 | 10500 |

### Q33. What does HAVING do?

**Answer:** `HAVING` filters the groups after GROUP BY. WHERE filters rows first, HAVING filters groups afterwards.

```sql
-- Branches that have more than one student
SELECT Branch, COUNT(*) AS Students
FROM Student
GROUP BY Branch
HAVING COUNT(*) > 1;

-- WHERE filters rows first, HAVING filters groups
SELECT Branch, MAX(CGPA) AS Top_CGPA
FROM Student
WHERE Scholarship >= 4500
GROUP BY Branch
HAVING MAX(CGPA) > 9.0;
```

**Output:**

| Branch | Students |
|---|---|
| CSE | 2 |
| IT | 2 |

| Branch | Top_CGPA |
|---|---|
| ECE | 9.2 |
| IT | 9.1 |

### Q34. What is the difference between WHERE and HAVING?

**Answer:** The key differences are:

| WHERE | HAVING |
|---|---|
| Filters individual rows | Filters groups made by GROUP BY |
| Runs before grouping | Runs after grouping and aggregation |
| Cannot use aggregate functions | Usually uses aggregates: HAVING COUNT(*) > 1 |
| Works in SELECT, UPDATE, DELETE | Works with SELECT (with GROUP BY) |

### Q35. What is the logical order of execution of a SELECT query?

**Answer:** The clauses run in this order, not the order they are written:

| Step | Clause | What happens |
|---|---|---|
| 1 | FROM / JOIN | Build the working set of rows |
| 2 | WHERE | Keep rows that match |
| 3 | GROUP BY | Form groups |
| 4 | HAVING | Keep groups that match |
| 5 | SELECT | Compute columns, aliases, window functions |
| 6 | DISTINCT | Remove duplicate rows |
| 7 | ORDER BY | Sort (can use SELECT aliases) |
| 8 | LIMIT / OFFSET | Return only part of the result |

This order explains common errors: WHERE cannot use a SELECT alias or an aggregate (they do not exist yet at step 2), but ORDER BY can use an alias.

### Q36. What is a CASE expression?

**Answer:** `CASE` is SQL's if-else: it returns a value for the first condition that is true, and the ELSE value if none is.

```sql
SELECT Name, CGPA,
       CASE
           WHEN CGPA >= 9.0 THEN 'Distinction'
           WHEN CGPA >= 8.7 THEN 'First Class'
           ELSE 'Good'
       END AS Grade
FROM Student;
```

**Output:**

| Name | CGPA | Grade |
|---|---|---|
| Amit | 8.9 | First Class |
| Neha | 9.1 | Distinction |
| Rohan | 8.5 | Good |
| Kavya | 9.2 | Distinction |
| Rahul | 8.7 | First Class |

### Q37. How do you handle NULL values?

**Answer:** NULL means "unknown", so any comparison with NULL (even `NULL = NULL`) is unknown, not true. Use `IS NULL` / `IS NOT NULL`, and `COALESCE` (or MySQL's `IFNULL`) to substitute a value. These examples use the Employees and Departments tables (David has no department).

```sql
SELECT * FROM Employees;
SELECT * FROM Departments;
```

**Output:**

| EmpID | EmpName | DeptID |
|---|---|---|
| 101 | Alice | 10 |
| 102 | Bob | 20 |
| 103 | Charlie | 30 |
| 104 | David | NULL |

| DeptID | DeptName |
|---|---|
| 10 | HR |
| 20 | IT |
| 30 | Finance |
| 40 | Marketing |

### Q38. Show IS NULL and COALESCE in action.

**Answer:** COALESCE returns the first non-NULL value in its list.

```sql
-- NULL is never equal to anything, so use IS NULL / IS NOT NULL
SELECT EmpName FROM Employees WHERE DeptID IS NULL;

-- COALESCE returns the first non-NULL value (IFNULL also works in MySQL)
SELECT EmpName, COALESCE(DeptID, 0) AS DeptID FROM Employees;
```

**Output:**

| EmpName |
|---|
| David |

| EmpName | DeptID |
|---|---|
| Alice | 10 |
| Bob | 20 |
| Charlie | 30 |
| David | 0 |
## 9. Joins

### Q39. What is a join and what are its types?

**Answer:** A join combines rows from two tables using a related column. All join examples use Employees and Departments, joined on `E.DeptID = D.DeptID`. Marketing (40) has no employees and David has no department, which is what makes the outer joins differ.

| Join | Returns | In MySQL? |
|---|---|---|
| INNER JOIN | Only rows that match in both tables | Yes |
| LEFT (OUTER) JOIN | All left rows; NULLs where the right side has no match | Yes |
| RIGHT (OUTER) JOIN | All right rows; NULLs where the left side has no match | Yes |
| FULL (OUTER) JOIN | All rows from both sides | No: emulate with LEFT JOIN UNION RIGHT JOIN |
| SELF JOIN | A table joined to itself using aliases | Yes |
| CROSS JOIN | Every row of A with every row of B (rows A x rows B) | Yes |

### Q40. What does INNER JOIN return?

**Answer:** Only employees whose department exists: Alice, Bob and Charlie. David (no department) and Marketing (no employees) are left out.

```sql
SELECT E.EmpName, D.DeptName
FROM Employees E
INNER JOIN Departments D
    ON E.DeptID = D.DeptID;
```

**Output:**

| EmpName | DeptName |
|---|---|
| Alice | HR |
| Bob | IT |
| Charlie | Finance |

### Q41. What does LEFT JOIN return?

**Answer:** Every employee; David appears with NULL for the department.

```sql
SELECT E.EmpName, D.DeptName
FROM Employees E
LEFT JOIN Departments D
    ON E.DeptID = D.DeptID;
```

**Output:**

| EmpName | DeptName |
|---|---|
| Alice | HR |
| Bob | IT |
| Charlie | Finance |
| David | NULL |

### Q42. What does RIGHT JOIN return?

**Answer:** Every department; Marketing appears with NULL for the employee.

```sql
SELECT E.EmpName, D.DeptName
FROM Employees E
RIGHT JOIN Departments D
    ON E.DeptID = D.DeptID;     -- join on DeptID, not EmpID
```

**Output:**

| EmpName | DeptName |
|---|---|
| Alice | HR |
| Bob | IT |
| Charlie | Finance |
| NULL | Marketing |

### Q43. How do you write a FULL OUTER JOIN in MySQL?

**Answer:** MySQL has no FULL OUTER JOIN, so it is written as a LEFT JOIN **UNION** a RIGHT JOIN. Both David and Marketing appear.

```sql
SELECT E.EmpName, D.DeptName
FROM Employees E LEFT JOIN Departments D ON E.DeptID = D.DeptID
UNION
SELECT E.EmpName, D.DeptName
FROM Employees E RIGHT JOIN Departments D ON E.DeptID = D.DeptID
ORDER BY EmpName;
```

**Output:**

| EmpName | DeptName |
|---|---|
| NULL | Marketing |
| Alice | HR |
| Bob | IT |
| Charlie | Finance |
| David | NULL |

### Q44. What is a SELF JOIN?

**Answer:** A table joined to itself with two aliases. Here each employee is matched with their manager in the same Staff table; LEFT JOIN keeps Alice, who has no manager.

```sql
SELECT * FROM Staff;

SELECT E.Name AS Employee,
       M.Name AS Manager
FROM Staff E
LEFT JOIN Staff M
    ON E.ManagerID = M.EmpID
ORDER BY E.EmpID;
```

**Output:**

| EmpID | Name | ManagerID |
|---|---|---|
| 1 | Alice | NULL |
| 2 | Bob | 1 |
| 3 | Charlie | 2 |
| 4 | David | 2 |
| 5 | Eva | 1 |

| Employee | Manager |
|---|---|
| Alice | NULL |
| Bob | Alice |
| Charlie | Bob |
| David | Bob |
| Eva | Alice |

### Q45. What is a CROSS JOIN?

**Answer:** It pairs every row of one table with every row of the other: 3 colours x 2 sizes = 6 rows.

```sql
-- Every colour with every size
SELECT C.Color, S.Size
FROM Colors C
CROSS JOIN Sizes S
ORDER BY C.Color, S.Size;
```

**Output:**

| Color | Size |
|---|---|
| Blue | M |
| Blue | S |
| Green | M |
| Green | S |
| Red | M |
| Red | S |

## 10. Set Operations

### Q46. What are set operations?

**Answer:** Set operations combine the rows of two queries. Both queries must return the same number of columns with compatible types. The examples use two department tables where Bob (102) is in both.

```sql
SELECT * FROM DeptA;
SELECT * FROM DeptB;
```

**Output:**

| EmpID | Name | Role |
|---|---|---|
| 101 | Alice | Manager |
| 102 | Bob | Analyst |
| 103 | Charlie | Developer |

| EmpID | Name | Role |
|---|---|---|
| 102 | Bob | Analyst |
| 104 | David | Analyst |
| 105 | Eve | Tester |

| Operator | Returns | Duplicates | MySQL |
|---|---|---|---|
| UNION | Rows in either query | Removed | Yes |
| UNION ALL | Rows in either query | Kept (faster) | Yes |
| INTERSECT | Rows in both queries | Removed | 8.0.31+ |
| EXCEPT (MINUS in Oracle) | Rows in the first query but not the second | Removed | 8.0.31+ |

### Q47. What is the difference between UNION and UNION ALL?

**Answer:** UNION removes duplicates, so Bob appears once; UNION ALL keeps them, so Bob appears twice, and it is faster because it skips the duplicate check. Neither guarantees row order: add ORDER BY when order matters.

```sql
SELECT EmpID, Name FROM DeptA
UNION                 -- duplicates removed
SELECT EmpID, Name FROM DeptB
ORDER BY EmpID;

SELECT EmpID, Name FROM DeptA
UNION ALL             -- duplicates kept
SELECT EmpID, Name FROM DeptB
ORDER BY EmpID;
```

**Output:**

| EmpID | Name |
|---|---|
| 101 | Alice |
| 102 | Bob |
| 103 | Charlie |
| 104 | David |
| 105 | Eve |

| EmpID | Name |
|---|---|
| 101 | Alice |
| 102 | Bob |
| 102 | Bob |
| 103 | Charlie |
| 104 | David |
| 105 | Eve |

### Q48. What do INTERSECT and EXCEPT return?

**Answer:** INTERSECT returns rows in both tables: only 102 Bob. EXCEPT returns rows in DeptA but not DeptB: 101 Alice and 103 Charlie. Both are available in MySQL from 8.0.31; Oracle calls EXCEPT `MINUS`.

```sql
SELECT EmpID, Name FROM DeptA
INTERSECT
SELECT EmpID, Name FROM DeptB;

SELECT EmpID, Name FROM DeptA
EXCEPT
SELECT EmpID, Name FROM DeptB;
```

**Output:**

| EmpID | Name |
|---|---|
| 102 | Bob |

| EmpID | Name |
|---|---|
| 101 | Alice |
| 103 | Charlie |

### Q49. How do you write INTERSECT and EXCEPT on older MySQL versions?

**Answer:** Use EXISTS and NOT EXISTS:

```sql
-- INTERSECT
SELECT A.EmpID, A.Name FROM DeptA A
WHERE EXISTS (SELECT 1 FROM DeptB B WHERE B.EmpID = A.EmpID);

-- EXCEPT
SELECT A.EmpID, A.Name FROM DeptA A
WHERE NOT EXISTS (SELECT 1 FROM DeptB B WHERE B.EmpID = A.EmpID);
```

**Output:**

| EmpID | Name |
|---|---|
| 102 | Bob |

| EmpID | Name |
|---|---|
| 101 | Alice |
| 103 | Charlie |

### Q50. What is the difference between JOIN and UNION?

**Answer:** The key differences are:

| JOIN | UNION |
|---|---|
| Combines columns from tables side by side | Stacks rows of two queries on top of each other |
| Tables linked by a condition (ON) | Queries must have the same number of columns with compatible types |
| Result can be wider than each table | Result has the same columns as each query |

## 11. Subqueries and CTEs

### Q51. What is a subquery and what are its types?

**Answer:** A subquery is a query inside another query, in WHERE, FROM or SELECT. The inner query runs first (or once per outer row, for a correlated subquery). Examples use the Emp and Dept tables.

```sql
SELECT * FROM Emp;
SELECT * FROM Dept;
```

**Output:**

| EmpID | Name | DeptID | Salary |
|---|---|---|---|
| 101 | Alice | 10 | 5000 |
| 102 | Bob | 20 | 6000 |
| 103 | Charlie | 20 | 7000 |
| 104 | David | 30 | 4500 |
| 105 | Eve | 30 | 5500 |

| DeptID | DeptName |
|---|---|
| 10 | HR |
| 20 | IT |
| 30 | Sales |

| Type | Returns / behaviour | Typical operator |
|---|---|---|
| Single-row | One value | =, <, > |
| Multiple-row | A list of values | IN, ANY, ALL |
| Multiple-column | Several columns | (a, b) IN (SELECT ...) |
| Correlated | Refers to the outer row; re-evaluated for each outer row | EXISTS, comparisons |
| Derived table / CTE | A subquery in FROM or a WITH clause, used like a table | FROM (...) t / WITH name AS (...) |

### Q52. Write a single-row subquery.

**Answer:** The inner query returns one value, the average salary 5600, and the outer query compares with it.

```sql
-- Employees earning more than the average salary
SELECT Name, Salary
FROM Emp
WHERE Salary > (SELECT AVG(Salary) FROM Emp);
```

**Output:**

| Name | Salary |
|---|---|
| Bob | 6000 |
| Charlie | 7000 |

### Q53. Write a multiple-row subquery.

**Answer:** The inner query returns a list, so the outer query uses IN.

```sql
-- Employees working in the HR or IT department
SELECT Name, Salary
FROM Emp
WHERE DeptID IN (SELECT DeptID FROM Dept
                 WHERE DeptName IN ('HR', 'IT'));
```

**Output:**

| Name | Salary |
|---|---|
| Alice | 5000 |
| Bob | 6000 |
| Charlie | 7000 |

### Q54. What is a correlated subquery?

**Answer:** The inner query refers to the outer row (E1.DeptID), so it is evaluated again for each employee. Who earns more than the average of their own department?

```sql
SELECT E1.Name, E1.DeptID, E1.Salary
FROM Emp E1
WHERE E1.Salary > (SELECT AVG(E2.Salary)
                   FROM Emp E2
                   WHERE E2.DeptID = E1.DeptID);
```

**Output:**

| Name | DeptID | Salary |
|---|---|---|
| Charlie | 20 | 7000 |
| Eve | 30 | 5500 |

### Q55. Show IN, EXISTS and NOT EXISTS with the Learner and Branch tables.

**Answer:** Simran's DeptID 4 has no row in Branch, so IN and EXISTS exclude her and NOT EXISTS returns only her.

```sql
SELECT * FROM Learner;
SELECT * FROM Branch;

SELECT Name, CGPA
FROM Learner
WHERE DeptID IN (SELECT DeptID FROM Branch);

SELECT L.Name
FROM Learner L
WHERE EXISTS (SELECT 1 FROM Branch B WHERE B.DeptID = L.DeptID);

SELECT L.Name, L.DeptID
FROM Learner L
WHERE NOT EXISTS (SELECT 1 FROM Branch B WHERE B.DeptID = L.DeptID);
```

**Output:**

| ID | Name | DeptID | CGPA |
|---|---|---|---|
| 1 | Amit | 1 | 8.9 |
| 2 | Neha | 1 | 9.4 |
| 3 | Rohan | 2 | 8.2 |
| 4 | Kavya | 2 | 9.1 |
| 5 | Rahul | 3 | 8.4 |
| 6 | Simran | 4 | 8.7 |

| DeptID | BranchName |
|---|---|
| 1 | CSE |
| 2 | ECE |
| 3 | MECH |

| Name | CGPA |
|---|---|
| Amit | 8.9 |
| Neha | 9.4 |
| Rohan | 8.2 |
| Kavya | 9.1 |
| Rahul | 8.4 |

| Name |
|---|
| Amit |
| Neha |
| Rohan |
| Kavya |
| Rahul |

| Name | DeptID |
|---|---|
| Simran | 4 |

### Q56. What is the difference between IN and EXISTS?

**Answer:** The key differences are:

| IN | EXISTS |
|---|---|
| Compares a value with the list a subquery returns | Checks whether the subquery returns at least one row |
| Good when the subquery result is small | Stops at the first match; good for large correlated checks |
| NOT IN returns no rows if the list contains a NULL | NOT EXISTS handles NULLs safely |
| Modern optimisers often run both the same way | Prefer NOT EXISTS over NOT IN |

### Q57. How do ANY and ALL work?

**Answer:** ECE students (DeptID 2) have CGPAs 8.2 and 9.1. `> ANY` means greater than at least one of them (above 8.2); `> ALL` means greater than every one (above 9.1).

```sql
-- Non-ECE students who beat AT LEAST ONE ECE student
SELECT Name, CGPA
FROM Learner
WHERE DeptID <> 2
  AND CGPA > ANY (SELECT CGPA FROM Learner WHERE DeptID = 2);

-- Non-ECE students who beat EVERY ECE student
SELECT Name, CGPA
FROM Learner
WHERE DeptID <> 2
  AND CGPA > ALL (SELECT CGPA FROM Learner WHERE DeptID = 2);
```

**Output:**

| Name | CGPA |
|---|---|
| Amit | 8.9 |
| Neha | 9.4 |
| Rahul | 8.4 |
| Simran | 8.7 |

| Name | CGPA |
|---|---|
| Neha | 9.4 |

| Expression | Meaning | Same as |
|---|---|---|
| x > ANY (list) | Greater than at least one value | x > MIN(list) |
| x > ALL (list) | Greater than every value | x > MAX(list) |
| x = ANY (list) | Equal to some value | x IN (list) |
| x <> ALL (list) | Different from every value | x NOT IN (list) |

### Q58. What is a CTE (WITH clause)?

**Answer:** A CTE (Common Table Expression) names a subquery at the top of the statement so the query reads in order, and it can be referenced more than once. MySQL supports CTEs (including recursive ones) from 8.0. This and the interview section use the Employee table.

```sql
SELECT * FROM Employee;

-- Departments whose average salary is above 55000
WITH DeptAvg AS (
    SELECT Department, AVG(Salary) AS AvgSalary
    FROM Employee
    GROUP BY Department
)
SELECT Department, ROUND(AvgSalary, 2) AS AvgSalary
FROM DeptAvg
WHERE AvgSalary > 55000
ORDER BY AvgSalary DESC;
```

**Output:**

| EmpID | Name | Department | Salary |
|---|---|---|---|
| 101 | Alice | HR | 60000 |
| 102 | Bob | HR | 55000 |
| 103 | Charlie | HR | 55000 |
| 104 | David | IT | 80000 |
| 105 | Eva | IT | 75000 |
| 106 | Frank | IT | 70000 |
| 107 | Grace | Sales | 70000 |
| 108 | Hannah | Sales | 45000 |
| 109 | Ian | Sales | 40000 |
| 110 | Jack | IT | 65000 |

| Department | AvgSalary |
|---|---|
| IT | 72500 |
| HR | 56666.67 |

### Q59. What is a recursive CTE?

**Answer:** A recursive CTE refers to itself. It has an anchor part and a recursive part joined by UNION ALL. It is used for hierarchies (org charts) and number series.

```sql
-- Org chart levels from the Staff table
WITH RECURSIVE Chain AS (
    SELECT EmpID, Name, ManagerID, 1 AS Level
    FROM Staff
    WHERE ManagerID IS NULL               -- anchor: the top boss
    UNION ALL
    SELECT S.EmpID, S.Name, S.ManagerID, C.Level + 1
    FROM Staff S
    JOIN Chain C ON S.ManagerID = C.EmpID -- recursive part
)
SELECT Name, Level FROM Chain ORDER BY Level, Name;
```

**Output:**

| Name | Level |
|---|---|
| Alice | 1 |
| Bob | 2 |
| Eva | 2 |
| Charlie | 3 |
| David | 3 |

## 12. Window Functions

### Q60. What is a window function?

**Answer:** A window function computes a value across a set of rows related to the current row, **without collapsing them** the way GROUP BY does. The syntax is `function() OVER (PARTITION BY ... ORDER BY ...)`. MySQL supports them from 8.0.

### Q61. What is the difference between ROW_NUMBER, RANK and DENSE_RANK?

**Answer:** Frank and Grace both earn 70,000. ROW_NUMBER gives them 3 and 4; RANK gives both 3 and then skips to 5; DENSE_RANK gives both 3 and continues with 4.

```sql
SELECT Name, Salary,
       ROW_NUMBER() OVER (ORDER BY Salary DESC) AS RowNum,
       RANK()       OVER (ORDER BY Salary DESC) AS Rnk,
       DENSE_RANK() OVER (ORDER BY Salary DESC) AS DenseRnk
FROM Employee
ORDER BY Salary DESC, Name;
```

**Output:**

| Name | Salary | RowNum | Rnk | DenseRnk |
|---|---|---|---|---|
| David | 80000 | 1 | 1 | 1 |
| Eva | 75000 | 2 | 2 | 2 |
| Frank | 70000 | 3 | 3 | 3 |
| Grace | 70000 | 4 | 3 | 3 |
| Jack | 65000 | 5 | 5 | 4 |
| Alice | 60000 | 6 | 6 | 5 |
| Bob | 55000 | 7 | 7 | 6 |
| Charlie | 55000 | 8 | 7 | 6 |
| Hannah | 45000 | 9 | 9 | 7 |
| Ian | 40000 | 10 | 10 | 8 |

| Function | Ties | Example |
|---|---|---|
| ROW_NUMBER() | Always unique numbers (tie order arbitrary) | 1, 2, 3, 4 |
| RANK() | Same rank, then skips | 1, 2, 2, 4 |
| DENSE_RANK() | Same rank, no gaps | 1, 2, 2, 3 |

### Q62. What does PARTITION BY do?

**Answer:** PARTITION BY restarts the calculation inside each group. Here ranking restarts in each department.

```sql
-- Rank employees inside each department
SELECT Department, Name, Salary,
       DENSE_RANK() OVER (PARTITION BY Department
                          ORDER BY Salary DESC) AS DeptRank
FROM Employee
ORDER BY Department, DeptRank, Name;
```

**Output:**

| Department | Name | Salary | DeptRank |
|---|---|---|---|
| HR | Alice | 60000 | 1 |
| HR | Bob | 55000 | 2 |
| HR | Charlie | 55000 | 2 |
| IT | David | 80000 | 1 |
| IT | Eva | 75000 | 2 |
| IT | Frank | 70000 | 3 |
| IT | Jack | 65000 | 4 |
| Sales | Grace | 70000 | 1 |
| Sales | Hannah | 45000 | 2 |
| Sales | Ian | 40000 | 3 |

### Q63. How do you show a group total next to every row?

**Answer:** SUM and AVG with OVER show the department total and average next to every employee row.

```sql
SELECT Name, Department, Salary,
       SUM(Salary)          OVER (PARTITION BY Department) AS DeptTotal,
       ROUND(AVG(Salary) OVER (PARTITION BY Department), 2) AS DeptAvg
FROM Employee
ORDER BY Department, Salary DESC, Name;
```

**Output:**

| Name | Department | Salary | DeptTotal | DeptAvg |
|---|---|---|---|---|
| Alice | HR | 60000 | 170000 | 56666.67 |
| Bob | HR | 55000 | 170000 | 56666.67 |
| Charlie | HR | 55000 | 170000 | 56666.67 |
| David | IT | 80000 | 290000 | 72500 |
| Eva | IT | 75000 | 290000 | 72500 |
| Frank | IT | 70000 | 290000 | 72500 |
| Jack | IT | 65000 | 290000 | 72500 |
| Grace | Sales | 70000 | 155000 | 51666.67 |
| Hannah | Sales | 45000 | 155000 | 51666.67 |
| Ian | Sales | 40000 | 155000 | 51666.67 |

### Q64. How do you calculate a running total?

**Answer:** `SUM(x) OVER (ORDER BY date)` adds each row to the total of all rows before it. (Sample table: Sales.)

```sql
SELECT SaleDate, Amount,
       SUM(Amount) OVER (ORDER BY SaleDate) AS RunningTotal
FROM Sales;
```

**Output:**

| SaleDate | Amount | RunningTotal |
|---|---|---|
| 2026-01-01 | 100 | 100 |
| 2026-01-02 | 250 | 350 |
| 2026-01-03 | 150 | 500 |
| 2026-01-04 | 300 | 800 |

### Q65. What do LAG and LEAD do?

**Answer:** `LAG()` reads a value from the previous row and `LEAD()` from the next row, useful for day-over-day change.

```sql
SELECT SaleDate, Amount,
       LAG(Amount)  OVER (ORDER BY SaleDate) AS PrevDay,
       LEAD(Amount) OVER (ORDER BY SaleDate) AS NextDay,
       Amount - LAG(Amount) OVER (ORDER BY SaleDate) AS ChangeFromPrev
FROM Sales;
```

**Output:**

| SaleDate | Amount | PrevDay | NextDay | ChangeFromPrev |
|---|---|---|---|---|
| 2026-01-01 | 100 | NULL | 250 | NULL |
| 2026-01-02 | 250 | 100 | 150 | 150 |
| 2026-01-03 | 150 | 250 | 300 | -100 |
| 2026-01-04 | 300 | 150 | NULL | 150 |

### Q66. What does NTILE do?

**Answer:** `NTILE(n)` splits ordered rows into n roughly equal buckets, for example salary bands.

```sql
SELECT Name, Salary,
       NTILE(3) OVER (ORDER BY Salary DESC) AS SalaryBand
FROM Employee
ORDER BY Salary DESC, Name;
```

**Output:**

| Name | Salary | SalaryBand |
|---|---|---|
| David | 80000 | 1 |
| Eva | 75000 | 1 |
| Frank | 70000 | 1 |
| Grace | 70000 | 1 |
| Jack | 65000 | 2 |
| Alice | 60000 | 2 |
| Bob | 55000 | 2 |
| Charlie | 55000 | 3 |
| Hannah | 45000 | 3 |
| Ian | 40000 | 3 |

## 13. Views and Indexes

### Q67. What is a view?

**Answer:** A view is a saved SELECT that behaves like a virtual table. It stores no data of its own and always shows the current data of its base tables. Views simplify complex queries and hide sensitive columns: here faculty can see Name and CGPA but not Scholarship.

```sql
CREATE VIEW FacultyView AS
SELECT Name, Branch, CGPA
FROM Student;

SELECT * FROM FacultyView;

DROP VIEW FacultyView;
```

**Output:**

| Name | Branch | CGPA |
|---|---|---|
| Amit | CSE | 8.9 |
| Neha | IT | 9.1 |
| Rohan | CSE | 8.5 |
| Kavya | ECE | 9.2 |
| Rahul | IT | 8.7 |

### Q68. What is the difference between a view and a table?

**Answer:** The key differences are:

| Table | View |
|---|---|
| Stores data physically | A saved query; stores no data (except materialized views in other DBMSs) |
| Changes only with DML on it | Always shows the current data of its base tables |
| Takes storage space | Takes almost no space |
| Used to hold data | Used to simplify queries and hide columns (security) |

### Q69. What is an index and how do you create one?

**Answer:** `CREATE INDEX` builds a lookup structure (a B+ tree in MySQL InnoDB) so searches on that column avoid a full table scan. A composite index on (Branch, CGPA) helps queries filtering on Branch, or on Branch and CGPA together, but not on CGPA alone (the **leftmost-prefix rule**). Use `EXPLAIN SELECT ...` to see whether a query uses an index. Indexes speed up reads but slow down INSERT, UPDATE and DELETE slightly, because the index must be updated too.

```sql
CREATE INDEX idx_name ON Student(Name);
CREATE UNIQUE INDEX idx_roll ON Student(RollNo);
CREATE INDEX idx_branch_cgpa ON Student(Branch, CGPA);     -- composite index

EXPLAIN SELECT Name, CGPA FROM Student WHERE Branch = 'CSE';

DROP INDEX idx_name ON Student;
```
## 14. Stored Programs: Triggers, Procedures and Cursors

### Q70. Why is DELIMITER used in MySQL stored programs?

**Answer:** MySQL stored programs use `DELIMITER //` so that the semicolons inside the body do not end the CREATE statement early. After the program, `DELIMITER ;` restores the normal delimiter.

### Q71. What is a trigger?

**Answer:** A trigger runs automatically before or after an INSERT, UPDATE or DELETE on a table. Inside it, `NEW` is the row being inserted or the new version of an updated row, and `OLD` is the row being deleted or the old version. This AFTER INSERT trigger writes an audit record for every new student:

```sql
CREATE TABLE StudentLog (
    LogID     INT AUTO_INCREMENT PRIMARY KEY,
    RollNo    INT,
    Action    VARCHAR(10),
    LoggedAt  DATETIME DEFAULT CURRENT_TIMESTAMP
);

DELIMITER //
CREATE TRIGGER trg_after_insert
AFTER INSERT ON Student
FOR EACH ROW
BEGIN
    INSERT INTO StudentLog (RollNo, Action)
    VALUES (NEW.RollNo, 'INSERT');
END //
DELIMITER ;

INSERT INTO Student VALUES (106, 'Simran', 'ECE', 8.6, 4800);
SELECT LogID, RollNo, Action FROM StudentLog;
```

**Output:**

| LogID | RollNo | Action |
|---|---|---|
| 1 | 106 | INSERT |

### Q72. How can a BEFORE trigger block bad data?

**Answer:** A BEFORE trigger can stop bad data before it is written. `SIGNAL` raises an error and the INSERT is rejected:

```sql
DELIMITER //
CREATE TRIGGER trg_check_cgpa
BEFORE INSERT ON Student
FOR EACH ROW
BEGIN
    IF NEW.CGPA > 10 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'CGPA cannot exceed 10';
    END IF;
END //
DELIMITER ;

INSERT INTO Student VALUES (107, 'Karan', 'IT', 11.5, 3000);
```

**Output:**

```text
ERROR 1644 (45000): CGPA cannot exceed 10
```

### Q73. Which row variables are available in each trigger type?

**Answer:** NEW and OLD availability depends on the event:

| Trigger | NEW | OLD | Typical use |
|---|---|---|---|
| BEFORE INSERT | Yes (can change it) | No | Validate or fill values |
| AFTER INSERT | Yes | No | Audit log |
| BEFORE / AFTER UPDATE | Yes | Yes | Track old and new values |
| BEFORE / AFTER DELETE | No | Yes | Archive deleted rows |

### Q74. What is a stored procedure?

**Answer:** A stored procedure is a named block of SQL stored in the database and run with `CALL`. It can take IN, OUT and INOUT parameters and run several statements as one unit. This MySQL procedure moves 2000 from Amit (101) to Neha (102) in one transaction, with an error handler that rolls back if anything fails.

```sql
SELECT * FROM Account;     -- before

DELIMITER //
CREATE PROCEDURE TransferMoney(
    IN p_from   INT,
    IN p_to     INT,
    IN p_amount DECIMAL(10,2)
)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;
    UPDATE Account SET Balance = Balance - p_amount WHERE AccNo = p_from;
    UPDATE Account SET Balance = Balance + p_amount WHERE AccNo = p_to;
    COMMIT;
END //
DELIMITER ;

CALL TransferMoney(101, 102, 2000);
SELECT * FROM Account;     -- after
```

**Output:**

| AccNo | Name | Balance |
|---|---|---|
| 101 | Amit | 10000 |
| 102 | Neha | 8000 |
| 103 | Rohan | 6000 |

| AccNo | Name | Balance |
|---|---|---|
| 101 | Amit | 8000 |
| 102 | Neha | 10000 |
| 103 | Rohan | 6000 |

Note: the `@variable` syntax seen in some notes is SQL Server (T-SQL) and does not run in MySQL. A production version would also check the balance before debiting.

### Q75. What is the difference between a stored procedure and a function?

**Answer:** The key differences are:

| Stored procedure | Function |
|---|---|
| Called with CALL | Used inside SQL expressions (SELECT f(x)) |
| Can return zero, one or many result sets, and values through OUT parameters | Must return exactly one value with RETURN |
| Can contain transactions (COMMIT, ROLLBACK) | Cannot commit or roll back |
| Can run INSERT, UPDATE, DELETE | Should not change data when used in queries |

### Q76. How do you create a function in MySQL?

**Answer:** A function returns one value and can be used in SELECT. `DETERMINISTIC` tells MySQL the same input always gives the same output.

```sql
DELIMITER //
CREATE FUNCTION GetGrade(p_cgpa DECIMAL(3,1))
RETURNS VARCHAR(20)
DETERMINISTIC
BEGIN
    RETURN CASE
        WHEN p_cgpa >= 9.0 THEN 'Distinction'
        WHEN p_cgpa >= 8.7 THEN 'First Class'
        ELSE 'Good'
    END;
END //
DELIMITER ;

SELECT Name, CGPA, GetGrade(CGPA) AS Grade FROM Student;
```

**Output:**

| Name | CGPA | Grade |
|---|---|---|
| Amit | 8.9 | First Class |
| Neha | 9.1 | Distinction |
| Rohan | 8.5 | Good |
| Kavya | 9.2 | Distinction |
| Rahul | 8.7 | First Class |

### Q77. What is a cursor?

**Answer:** A cursor lets a stored procedure process a result set one row at a time: DECLARE the cursor, OPEN it, FETCH rows in a loop until a NOT FOUND handler sets a flag, then CLOSE it. This procedure gives every employee a 10% hike.

```sql
SELECT * FROM Payroll;     -- before

DELIMITER //
CREATE PROCEDURE GiveHike()
BEGIN
    DECLARE v_id   INT;
    DECLARE v_sal  DECIMAL(10,2);
    DECLARE done   INT DEFAULT 0;
    DECLARE cur CURSOR FOR SELECT EmpID, Salary FROM Payroll;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

    OPEN cur;
    read_loop: LOOP
        FETCH cur INTO v_id, v_sal;
        IF done = 1 THEN LEAVE read_loop; END IF;
        UPDATE Payroll SET Salary = v_sal * 1.10 WHERE EmpID = v_id;
    END LOOP;
    CLOSE cur;
END //
DELIMITER ;

CALL GiveHike();
SELECT * FROM Payroll;     -- after
```

**Output:**

| EmpID | EmpName | Salary |
|---|---|---|
| 1 | Amit | 50000 |
| 2 | Neha | 40000 |
| 3 | Rohan | 30000 |
| 4 | Karan | 45000 |

| EmpID | EmpName | Salary |
|---|---|---|
| 1 | Amit | 55000 |
| 2 | Neha | 44000 |
| 3 | Rohan | 33000 |
| 4 | Karan | 49500 |

### Q78. Why should cursors be avoided when possible?

**Answer:** Cursors are slow because they work row by row. The same result comes from one set-based statement, which is what you should use unless each row truly needs separate logic:

```sql
UPDATE Payroll SET Salary = Salary * 1.10;
```

## 15. Comparisons: DROP vs DELETE vs TRUNCATE, CHAR vs VARCHAR

### Q79. Show DELETE and TRUNCATE in action.

**Answer:** DELETE removes the IT students (2 rows, leaving 3); TRUNCATE then removes all remaining rows at once.

```sql
DELETE FROM Student WHERE Branch = 'IT';
SELECT COUNT(*) AS AfterDelete FROM Student;

TRUNCATE TABLE Student;
SELECT COUNT(*) AS AfterTruncate FROM Student;
```

**Output:**

| AfterDelete |
|---|
| 3 |

| AfterTruncate |
|---|
| 0 |

### Q80. What is the difference between DELETE, TRUNCATE and DROP?

**Answer:** The key differences are:

| Feature | DELETE | TRUNCATE | DROP |
|---|---|---|---|
| Type | DML | DDL | DDL |
| Removes | Chosen rows (WHERE) or all rows | All rows | The whole table: rows, structure, indexes |
| WHERE allowed | Yes | No | No |
| Triggers fire | Yes (DELETE triggers) | No | No |
| AUTO_INCREMENT | Keeps counting | Reset to the start | Gone with the table |
| Speed | Slower: row by row, logged | Fast: deallocates pages | Fast |
| Rollback (MySQL) | Yes, inside a transaction | No: implicit commit | No: implicit commit |
| Rollback (PostgreSQL, SQL Server) | Yes | Yes, inside a transaction | Yes, inside a transaction |

### Q81. What is the difference between CHAR and VARCHAR?

**Answer:** The key differences are:

| CHAR(n) | VARCHAR(n) |
|---|---|
| Fixed length: always uses n characters of space | Variable length: uses only the characters stored plus 1-2 length bytes |
| Shorter values are padded with spaces (trailing spaces removed on read in MySQL) | No padding |
| Slightly faster for values of constant length | Saves space when lengths vary |
| Max 255 characters | Max 65,535 bytes per row in MySQL (shared by all columns) |
| Use for: Gender CHAR(1), State code CHAR(2) | Use for: Name, Email, Address |

## 16. SQL Interview Queries

These use the Employee table (10 employees in HR, IT and Sales, with ties at 70,000 and 55,000), plus small tables introduced where needed.

### Q82. Find the second highest salary.

**Answer:** The highest salary is 80,000 (David), so the second highest is 75,000 (Eva). Method 1 takes the MAX below the MAX; method 2 uses DENSE_RANK, which also handles ties correctly.

```sql
-- Method 1: MAX below the MAX
SELECT MAX(Salary) AS SecondHighest
FROM Employee
WHERE Salary < (SELECT MAX(Salary) FROM Employee);

-- Method 2: DENSE_RANK
SELECT DISTINCT Salary AS SecondHighest
FROM (SELECT Salary,
             DENSE_RANK() OVER (ORDER BY Salary DESC) AS rnk
      FROM Employee) t
WHERE rnk = 2;
```

**Output:**

| SecondHighest |
|---|
| 75000 |

| SecondHighest |
|---|
| 75000 |

### Q83. Find the employees with the third highest salary.

**Answer:** With DENSE_RANK, the third highest distinct salary is 70,000, shared by Frank and Grace, and both are returned.

```sql
SELECT Name, Salary
FROM (SELECT Name, Salary,
             DENSE_RANK() OVER (ORDER BY Salary DESC) AS rnk
      FROM Employee) t
WHERE rnk = 3
ORDER BY Name;     -- Frank and Grace tie at 70000
```

**Output:**

| Name | Salary |
|---|---|
| Frank | 70000 |
| Grace | 70000 |

### Q84. Find the Nth highest salary.

**Answer:** `LIMIT 1 OFFSET N-1` on the distinct salaries gives the Nth highest. For N = 3 the answer is 70,000.

```sql
-- N = 3, so OFFSET = 2
SELECT DISTINCT Salary AS ThirdHighest
FROM Employee
ORDER BY Salary DESC
LIMIT 1 OFFSET 2;
```

**Output:**

| ThirdHighest |
|---|
| 70000 |

### Q85. Find the highest salary in each department.

**Answer:** GROUP BY with MAX gives one row per department.

```sql
SELECT Department, MAX(Salary) AS HighestSalary
FROM Employee
GROUP BY Department
ORDER BY Department;
```

**Output:**

| Department | HighestSalary |
|---|---|
| HR | 60000 |
| IT | 80000 |
| Sales | 70000 |

### Q86. Find the top 3 salaries in each department.

**Answer:** DENSE_RANK with PARTITION BY ranks inside each department, then the outer query keeps ranks 1 to 3. Ties share a rank, so Bob and Charlie (both 55,000) are both kept.

```sql
SELECT Department, Name, Salary
FROM (SELECT Department, Name, Salary,
             DENSE_RANK() OVER (PARTITION BY Department
                                ORDER BY Salary DESC) AS rnk
      FROM Employee) t
WHERE rnk <= 3
ORDER BY Department, Salary DESC, Name;
```

**Output:**

| Department | Name | Salary |
|---|---|---|
| HR | Alice | 60000 |
| HR | Bob | 55000 |
| HR | Charlie | 55000 |
| IT | David | 80000 |
| IT | Eva | 75000 |
| IT | Frank | 70000 |
| Sales | Grace | 70000 |
| Sales | Hannah | 45000 |
| Sales | Ian | 40000 |

### Q87. Find employees earning more than their department average.

**Answer:** A correlated subquery compares each employee with the average of their own department.

```sql
SELECT E.Name, E.Department, E.Salary
FROM Employee E
WHERE E.Salary > (SELECT AVG(Salary)
                  FROM Employee
                  WHERE Department = E.Department)
ORDER BY E.Department, E.Salary DESC;
```

**Output:**

| Name | Department | Salary |
|---|---|---|
| Alice | HR | 60000 |
| David | IT | 80000 |
| Eva | IT | 75000 |
| Grace | Sales | 70000 |

### Q88. Count employees in each department.

**Answer:** GROUP BY with COUNT, sorted by the count and then by department name.

```sql
SELECT Department, COUNT(*) AS Employees
FROM Employee
GROUP BY Department
ORDER BY Employees DESC, Department;
```

**Output:**

| Department | Employees |
|---|---|
| IT | 4 |
| HR | 3 |
| Sales | 3 |

### Q89. Find duplicate records.

**Answer:** Amit appears three times and Neha twice in the Customer table. GROUP BY with HAVING COUNT(*) > 1 finds them.

```sql
SELECT * FROM Customer;

SELECT Name, Email, COUNT(*) AS Times
FROM Customer
GROUP BY Name, Email
HAVING COUNT(*) > 1;
```

**Output:**

| ID | Name | Email |
|---|---|---|
| 1 | Amit | amit@mail.com |
| 2 | Neha | neha@mail.com |
| 3 | Amit | amit@mail.com |
| 4 | Rohan | rohan@mail.com |
| 5 | Neha | neha@mail.com |
| 6 | Amit | amit@mail.com |

| Name | Email | Times |
|---|---|---|
| Amit | amit@mail.com | 3 |
| Neha | neha@mail.com | 2 |

### Q90. Delete duplicate records, keeping one copy.

**Answer:** A self-join DELETE removes every row that has a twin with a smaller ID, so the row with the smallest ID is kept.

```sql
DELETE C1
FROM Customer C1
JOIN Customer C2
    ON C1.Name  = C2.Name
   AND C1.Email = C2.Email
   AND C1.ID    > C2.ID;

SELECT * FROM Customer;
```

**Output:**

| ID | Name | Email |
|---|---|---|
| 1 | Amit | amit@mail.com |
| 2 | Neha | neha@mail.com |
| 4 | Rohan | rohan@mail.com |

Alternative that works in any database: `DELETE FROM Customer WHERE ID NOT IN (SELECT MinID FROM (SELECT MIN(ID) AS MinID FROM Customer GROUP BY Name, Email) t);` (the extra derived table avoids MySQL error 1093).

### Q91. Fetch the first and last record of a table.

**Answer:** Sort by the key ascending for the first row and descending for the last.

```sql
SELECT * FROM Employee ORDER BY EmpID ASC  LIMIT 1;     -- first

SELECT * FROM Employee ORDER BY EmpID DESC LIMIT 1;     -- last
```

**Output:**

| EmpID | Name | Department | Salary |
|---|---|---|---|
| 101 | Alice | HR | 60000 |

| EmpID | Name | Department | Salary |
|---|---|---|---|
| 110 | Jack | IT | 65000 |

### Q92. Fetch even and odd rows.

**Answer:** Using ROW_NUMBER() means the answer is by position, so it still works when IDs have gaps.

```sql
-- Even rows
SELECT EmpID, Name
FROM (SELECT EmpID, Name,
             ROW_NUMBER() OVER (ORDER BY EmpID) AS rn
      FROM Employee) t
WHERE rn % 2 = 0;

-- Odd rows
SELECT EmpID, Name
FROM (SELECT EmpID, Name,
             ROW_NUMBER() OVER (ORDER BY EmpID) AS rn
      FROM Employee) t
WHERE rn % 2 = 1;
```

**Output:**

| EmpID | Name |
|---|---|
| 102 | Bob |
| 104 | David |
| 106 | Frank |
| 108 | Hannah |
| 110 | Jack |

| EmpID | Name |
|---|---|
| 101 | Alice |
| 103 | Charlie |
| 105 | Eva |
| 107 | Grace |
| 109 | Ian |

### Q93. Find employees without a manager.

**Answer:** Use IS NULL on ManagerID (never `= NULL`). Sample table: Worker.

```sql
SELECT * FROM Worker;

SELECT EmpID, Name, Designation
FROM Worker
WHERE ManagerID IS NULL;
```

**Output:**

| EmpID | Name | Designation | ManagerID |
|---|---|---|---|
| 1 | Alice | CEO | NULL |
| 2 | Bob | Manager | 1 |
| 3 | Charlie | Team Lead | 2 |
| 4 | David | Developer | 2 |
| 5 | Eva | HR | 1 |
| 6 | Frank | Developer | 3 |
| 7 | Grace | Consultant | NULL |
| 8 | Hannah | Intern | 3 |
| 9 | Ian | Intern | 2 |
| 10 | Jack | Intern | 2 |

| EmpID | Name | Designation |
|---|---|---|
| 1 | Alice | CEO |
| 7 | Grace | Consultant |

### Q94. Find the manager with the most direct reports.

**Answer:** Join each employee to their manager, count per manager, and keep the manager whose count equals the maximum. Bob manages Charlie, David, Ian and Jack (4).

```sql
SELECT M.EmpID, M.Name, COUNT(E.EmpID) AS Reports
FROM Worker E
JOIN Worker M ON E.ManagerID = M.EmpID
GROUP BY M.EmpID, M.Name
HAVING COUNT(E.EmpID) = (
    SELECT MAX(cnt)
    FROM (SELECT ManagerID, COUNT(*) AS cnt
          FROM Worker
          WHERE ManagerID IS NOT NULL
          GROUP BY ManagerID) t
);
```

**Output:**

| EmpID | Name | Reports |
|---|---|---|
| 2 | Bob | 4 |

### Q95. Find names that start with A.

**Answer:** `LIKE 'A%'` matches any name beginning with A. Sample table: People.

```sql
SELECT * FROM People;

SELECT FirstName, LastName, Department
FROM People
WHERE FirstName LIKE 'A%';
```

**Output:**

| ID | FirstName | LastName | Department |
|---|---|---|---|
| 1 | Alice | Johnson | HR |
| 2 | Bob | Smith | IT |
| 3 | Amanda | Brown | Finance |
| 4 | Charlie | Davis | IT |
| 5 | Aarav | Patel | Sales |
| 6 | David | Wilson | HR |
| 7 | Anthony | Taylor | Finance |
| 8 | Hannah | Anderson | Sales |

| FirstName | LastName | Department |
|---|---|---|
| Alice | Johnson | HR |
| Amanda | Brown | Finance |
| Aarav | Patel | Sales |
| Anthony | Taylor | Finance |

### Q96. Fetch every alternate row (1st, 3rd, 5th ...).

**Answer:** ROW_NUMBER numbers the rows by position, and `rn % 2 = 1` keeps the odd positions.

```sql
-- Every alternate row: 1st, 3rd, 5th ...
SELECT ID, FirstName, Department
FROM (SELECT *, ROW_NUMBER() OVER (ORDER BY ID) AS rn
      FROM People) t
WHERE rn % 2 = 1;
```

**Output:**

| ID | FirstName | Department |
|---|---|---|
| 1 | Alice | HR |
| 3 | Amanda | Finance |
| 5 | Aarav | Sales |
| 7 | Anthony | Finance |

### Q97. Swap the values of two columns.

**Answer:** In MySQL, `UPDATE t SET a = b, b = a` does **not** swap, because MySQL assigns left to right (so both columns end up equal). Standard SQL engines such as PostgreSQL, SQL Server and SQLite evaluate every right-hand side first, so the plain form swaps there. In MySQL, join the table to itself so the old values are read from the second copy:

```sql
SELECT ID, FirstName, LastName FROM People WHERE ID <= 3;     -- before

-- PostgreSQL / SQL Server / SQLite
UPDATE People SET FirstName = LastName, LastName = FirstName;

-- MySQL: self-join update
UPDATE People P1
JOIN People P2 ON P1.ID = P2.ID
SET P1.FirstName = P2.LastName,
    P1.LastName  = P2.FirstName;

SELECT ID, FirstName, LastName FROM People WHERE ID <= 3;     -- after
```

**Output (after running the version for your database once):**

| ID | FirstName | LastName |
|---|---|---|
| 1 | Alice | Johnson |
| 2 | Bob | Smith |
| 3 | Amanda | Brown |

| ID | FirstName | LastName |
|---|---|---|
| 1 | Johnson | Alice |
| 2 | Smith | Bob |
| 3 | Brown | Amanda |

## 17. MySQL vs Other Databases

### Q98. What are the main syntax differences between MySQL and SQLite?

**Answer:** The same logic often needs different syntax:

| Feature | MySQL 8 | SQLite |
|---|---|---|
| Change column type | ALTER TABLE ... MODIFY | Not supported: rebuild the table |
| Rename table | RENAME TABLE a TO b | ALTER TABLE a RENAME TO b |
| Remove all rows | TRUNCATE TABLE t | DELETE FROM t |
| Auto numbering | AUTO_INCREMENT | INTEGER PRIMARY KEY (AUTOINCREMENT) |
| Stored procedures, cursors | Supported | Not supported |
| Triggers | DELIMITER // ... BEGIN ... END | BEGIN ... END; (no DELIMITER) |
| Users and GRANT | Supported | Not supported (file-based database) |

### Q99. How do you get the top N rows in different databases?

**Answer:** Each database has its own syntax:

| Database | Syntax |
|---|---|
| MySQL / PostgreSQL / SQLite | SELECT ... ORDER BY Salary DESC LIMIT 3 |
| SQL Server | SELECT TOP 3 ... ORDER BY Salary DESC |
| Oracle 12c+ / Standard SQL | SELECT ... ORDER BY Salary DESC FETCH FIRST 3 ROWS ONLY |

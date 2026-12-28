# Object-Oriented Programming (OOP) in C++: Questions and Answers

All programs are standard C++17 and were compiled and run; the output shown is the real output.

## 1. Introduction to OOP

### Q1. What is Object-Oriented Programming (OOP)?

**Answer:** Object-Oriented Programming is a programming paradigm in which programs are designed using **classes** and **objects**. It combines data (attributes or variables) and functions (methods) into a single unit called a class. Objects are created from the class to represent real-world entities such as a student, a bank account or a car.

OOP makes programs easier to understand, reuse, maintain and secure. It is based on four main concepts, the **four pillars of OOP**: Encapsulation, Abstraction, Inheritance and Polymorphism.

### Q2. What are the advantages of OOP?

**Answer:**

- **Reusability:** existing classes can be reused through inheritance.
- **Data security:** data hiding protects members from unwanted access.
- **Easy maintenance:** code is organised into independent classes.
- **Real-world modelling:** classes map naturally to real entities.
- **Scalability:** new features can be added with little change to existing code.

### Q3. What is the difference between POP and OOP?

**Answer:** POP (Procedure-Oriented Programming) and OOP differ as follows:

| POP | OOP |
|---|---|
| Program is organised using functions | Program is organised using classes and objects |
| Focuses on functions (procedures) | Focuses on objects (data + behaviour) |
| Data and functions are separate | Data and functions are combined into a single unit called a class |
| Follows a top-down approach | Follows a bottom-up approach |
| Data is less secure; global data can be accessed by any function | Data is more secure using data hiding (encapsulation) |
| Code reusability is limited | Code reusability is high using inheritance |
| Not well suited for large and complex programs | Suitable for large and complex programs |
| Adding new features is more difficult | Adding new features is easier |
| No access specifiers | Uses access specifiers: public, private, protected |
| Examples: C, Pascal, FORTRAN | Examples: C++, Java, Python, C# |

## 2. Classes and Objects

### Q4. What is a class?

**Answer:** A class is a **user-defined data type**, or a blueprint, used to create objects. It defines the data members (variables) and member functions (methods) that its objects will have. A class only describes the properties and behaviour of an object; no memory is allocated for its data members until an object is created. Many objects can be created from the same class, all with the same structure but different values.

### Q5. What is an object?

**Answer:** An object is an **instance of a class** that represents a real-world entity. An object occupies memory when it is created. It has its own copy of the data members defined in the class and can call the member functions of that class.

### Q6. Write a program to create a class and its objects.

**Answer:** The Teacher class has the attributes name, dept, salary and subject, and a member function changeDept(). From this single class we create two objects, t1 and t2, each storing its own data. Calling `t1.changeDept("CSE")` changes only t1's department. One class is reused to create many objects without rewriting the same variables and functions.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Teacher {
public:
    string name;
    string dept;
    double salary;
    string subject;

    void changeDept(string newDept) {
        dept = newDept;
    }
};

int main() {
    Teacher t1;
    t1.name = "Narendar";
    t1.dept = "IT";
    t1.salary = 25000;
    t1.subject = "OOP";

    Teacher t2;
    t2.name = "Ravi";
    t2.dept = "CSE";
    t2.salary = 30000;
    t2.subject = "DBMS";

    t1.changeDept("CSE");

    cout << t1.name << " - " << t1.dept << " - " << t1.subject << endl;
    cout << t2.name << " - " << t2.dept << " - " << t2.subject << endl;
    return 0;
}
```

**Output:**

```text
Narendar - CSE - OOP
Ravi - CSE - DBMS
```

### Q7. What is the difference between a class and an object?

**Answer:** The key differences are:

| Class | Object |
|---|---|
| A blueprint or user-defined data type | An instance of a class |
| Logical entity | Real (physical) entity |
| Does not occupy memory for data when declared | Occupies memory when created |
| Declared once | Many objects can be created from one class |
| Example: class Teacher { ... }; | Example: Teacher t1, t2; |

### Q8. What is the difference between a class and a structure in C++?

**Answer:** In C++, class and struct are almost identical. The only real differences are the **default access level** and the **default inheritance mode**.

| Class | Structure (struct) |
|---|---|
| Members are private by default | Members are public by default |
| Default inheritance is private | Default inheritance is public |
| Typically used for objects with data hiding and behaviour | Typically used for simple groups of data |
| Declared with the class keyword | Declared with the struct keyword |

## 3. Access Specifiers

### Q9. What are access specifiers?

**Answer:** Access specifiers (access modifiers) are keywords that control the accessibility of the data members and member functions of a class. C++ provides three: **public**, **private** and **protected**. If no specifier is written, members of a class are private by default. They implement data hiding, improve security, and support encapsulation and inheritance.

| Specifier | Same class | Derived class | Outside the class |
|---|---|---|---|
| public | Yes | Yes | Yes |
| protected | Yes | Yes | No |
| private | Yes | No | No |

### Q10. Write a program that uses all three access specifiers.

**Answer:** `marks` is private, so it cannot be accessed outside the class. `rollNo` is protected, so it can be used inside the class and in derived classes, but not through an object. `setData()` and `display()` are public, so they can be called using the object `s`.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
private:
    int marks;          // only inside this class
protected:
    int rollNo;         // this class + derived classes
public:
    string name;        // accessible everywhere

    void setData(string n, int r, int m) {
        name = n;
        rollNo = r;
        marks = m;
    }

    void display() {
        cout << "Name: " << name << endl;
        cout << "Roll No: " << rollNo << endl;
        cout << "Marks: " << marks << endl;
    }
};

int main() {
    Student s;
    s.setData("Narendar", 101, 92);
    s.display();
    // s.marks = 95;   // error: marks is private
    // s.rollNo = 5;   // error: rollNo is protected
    return 0;
}
```

**Output:**

```text
Name: Narendar
Roll No: 101
Marks: 92
```

## 4. Four Pillars of OOP

### Q11. What are the four pillars of OOP?

**Answer:**

- **Encapsulation:** binding data and functions into one unit (class) and hiding the data.
- **Abstraction:** showing only essential features and hiding implementation details.
- **Inheritance:** one class acquiring the properties and behaviour of another.
- **Polymorphism:** one name or operator behaving differently in different contexts.

### Q12. What is encapsulation?

**Answer:** Encapsulation is the process of combining data members and member functions into a single unit called a class, and restricting direct access to the data from outside the class. The data can be read or modified only through the public member functions the class provides (getters and setters). This makes the program more secure and easier to maintain. Encapsulation is how C++ implements **data hiding**.

Below, `balance` is private, so it cannot be accessed directly. `setBalance()` and `getBalance()` store and read it safely, and `setBalance()` also rejects negative amounts.

```cpp
#include <iostream>
#include <string>
using namespace std;

class BankAccount {
private:
    double balance;

public:
    BankAccount() { balance = 0; }

    void setBalance(double amount) {
        if (amount >= 0)
            balance = amount;
        else
            cout << "Invalid amount" << endl;
    }

    double getBalance() {
        return balance;
    }
};

int main() {
    BankAccount acc;
    acc.setBalance(5000);
    cout << "Balance: " << acc.getBalance() << endl;
    acc.setBalance(-200);
    cout << "Balance: " << acc.getBalance() << endl;
    return 0;
}
```

**Output:**

```text
Balance: 5000
Invalid amount
Balance: 5000
```

### Q13. What is abstraction?

**Answer:** Abstraction is the process of showing only the essential information to the user while hiding the internal implementation details. The user knows **what** an object does, not **how** it does it. This reduces complexity. In C++, abstraction is achieved using classes with access specifiers, and abstract classes (pure virtual functions).

Below, the Car class offers a public `startCar()`. The real work is done by the private `startEngine()`, which is hidden from the user.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Car {
public:
    void startCar() {
        startEngine();
        cout << "Car started" << endl;
    }

private:
    void startEngine() {
        cout << "Fuel injected, engine running" << endl;
    }
};

int main() {
    Car c;
    c.startCar();
    // c.startEngine();   // error: startEngine is private
    return 0;
}
```

**Output:**

```text
Fuel injected, engine running
Car started
```

### Q14. What is the difference between encapsulation and abstraction?

**Answer:** The key differences are:

| Encapsulation | Abstraction |
|---|---|
| Wraps data and functions into a single unit (class) | Shows only essential features and hides implementation details |
| Focuses on how data is protected | Focuses on what an object does |
| Achieved using classes and access specifiers (private, public) | Achieved using classes, access specifiers, abstract classes and interfaces |
| Solves the problem at the implementation level | Solves the problem at the design level |
| Example: private balance with getBalance() / setBalance() | Example: startCar() hides startEngine() |

## 5. Inheritance

### Q15. What is inheritance?

**Answer:** Inheritance is the process by which one class acquires the properties (data members) and behaviour (member functions) of another class. The class whose members are inherited is the **Base (Parent)** class, and the class that inherits them is the **Derived (Child)** class. Inheritance promotes code reusability, reduces duplication and makes programs easier to extend.

**Syntax:** `class Derived : access-mode Base { ... };` where access-mode is public, protected or private. Private members of the base class are never directly accessible in the derived class.

### Q16. What are the modes of inheritance?

**Answer:** The inheritance mode decides how the base members appear inside the derived class:

| Base class member | public inheritance | protected inheritance | private inheritance |
|---|---|---|---|
| public | public | protected | private |
| protected | protected | protected | private |
| private | Not accessible | Not accessible | Not accessible |

### Q17. Show the three modes of inheritance in a program.

**Answer:** All three derived classes can use the base class's public and protected members inside themselves, but only `PublicDerived` keeps `x` public, so only it can be used as `obj.x` from main().

```cpp
#include <iostream>
#include <string>
using namespace std;

class Base {
public:
    int x = 1;
protected:
    int y = 2;
private:
    int z = 3;          // never accessible in derived classes
};

class PublicDerived : public Base {
public:
    void show() { cout << "Public:    x=" << x << ", y=" << y << endl; }
};

class ProtectedDerived : protected Base {
public:
    void show() { cout << "Protected: x=" << x << ", y=" << y << endl; }
};

class PrivateDerived : private Base {
public:
    void show() { cout << "Private:   x=" << x << ", y=" << y << endl; }
};

int main() {
    PublicDerived a;
    ProtectedDerived b;
    PrivateDerived c;
    a.show();
    b.show();
    c.show();
    cout << "a.x from main = " << a.x << endl;   // allowed: x stays public
    // cout << b.x;   // error: x is protected in ProtectedDerived
    // cout << c.x;   // error: x is private in PrivateDerived
    return 0;
}
```

**Output:**

```text
Public:    x=1, y=2
Protected: x=1, y=2
Private:   x=1, y=2
a.x from main = 1
```

### Q18. What are the types of inheritance?

**Answer:** C++ supports five types of inheritance:

| Type | Structure | Example |
|---|---|---|
| Single | One base, one derived | Animal -> Dog |
| Multiple | One derived, many bases | Father, Mother -> Child |
| Multilevel | Chain of inheritance | GrandFather -> Father -> Son |
| Hierarchical | Many derived, one base | Animal -> Dog, Cat |
| Hybrid | Combination of two or more types | A -> B, C -> D |

### Q19. What is single inheritance?

**Answer:** One derived class inherits from one base class. Dog inherits from Animal, so it can use `eat()` without defining it again, and it also has its own `bark()`.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Animal {
public:
    void eat() { cout << "Animal is eating" << endl; }
};

class Dog : public Animal {
public:
    void bark() { cout << "Dog is barking" << endl; }
};

int main() {
    Dog d;
    d.eat();    // inherited
    d.bark();   // own function
    return 0;
}
```

**Output:**

```text
Animal is eating
Dog is barking
```

### Q20. What is multiple inheritance?

**Answer:** One derived class inherits from more than one base class. Child inherits from both Father and Mother, so it can access both `house()` and `jewellery()`.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Father {
public:
    void house() { cout << "House from Father" << endl; }
};

class Mother {
public:
    void jewellery() { cout << "Jewellery from Mother" << endl; }
};

class Child : public Father, public Mother {
public:
    void study() { cout << "Child is studying" << endl; }
};

int main() {
    Child c;
    c.house();
    c.jewellery();
    c.study();
    return 0;
}
```

**Output:**

```text
House from Father
Jewellery from Mother
Child is studying
```

### Q21. What is multilevel inheritance?

**Answer:** A class inherits from another derived class, forming a chain. Father inherits from GrandFather and Son inherits from Father, so a Son object can call `land()`, `car()` and `bike()`.

```cpp
#include <iostream>
#include <string>
using namespace std;

class GrandFather {
public:
    void land() { cout << "Land from GrandFather" << endl; }
};

class Father : public GrandFather {
public:
    void car() { cout << "Car from Father" << endl; }
};

class Son : public Father {
public:
    void bike() { cout << "Son's own bike" << endl; }
};

int main() {
    Son s;
    s.land();
    s.car();
    s.bike();
    return 0;
}
```

**Output:**

```text
Land from GrandFather
Car from Father
Son's own bike
```

### Q22. What is hierarchical inheritance?

**Answer:** Multiple derived classes inherit from the same base class. Dog and Cat both inherit `eat()` from Animal, and each adds its own function.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Animal {
public:
    void eat() { cout << "Animal is eating" << endl; }
};

class Dog : public Animal {
public:
    void bark() { cout << "Dog is barking" << endl; }
};

class Cat : public Animal {
public:
    void meow() { cout << "Cat is meowing" << endl; }
};

int main() {
    Dog d;
    d.eat();
    d.bark();

    Cat c;
    c.eat();
    c.meow();
    return 0;
}
```

**Output:**

```text
Animal is eating
Dog is barking
Animal is eating
Cat is meowing
```

### Q23. What is hybrid inheritance?

**Answer:** Hybrid inheritance combines two or more types, such as hierarchical and multiple. B and C inherit from A (hierarchical), and D inherits from both B and C (multiple). Because D contains **two copies of A**, calling `obj.showA()` directly is ambiguous and will not compile, so it is called through a specific path with `obj.B::showA()`. This situation is the Diamond Problem.

```cpp
#include <iostream>
#include <string>
using namespace std;

class A {
public:
    void showA() { cout << "Class A" << endl; }
};

class B : public A {
public:
    void showB() { cout << "Class B" << endl; }
};

class C : public A {
public:
    void showC() { cout << "Class C" << endl; }
};

class D : public B, public C {
public:
    void showD() { cout << "Class D" << endl; }
};

int main() {
    D obj;
    obj.B::showA();   // obj.showA() alone is ambiguous
    obj.showB();
    obj.showC();
    obj.showD();
    return 0;
}
```

**Output:**

```text
Class A
Class B
Class C
Class D
```

### Q24. What is the Diamond Problem?

**Answer:** The Diamond Problem occurs in multiple or hybrid inheritance when a class inherits from two classes that both inherit from the same base class. The most derived class receives **two copies** of the base class, so the compiler cannot decide which copy of a base member to use. Below, `obj.display()` would be ambiguous, so the path must be named explicitly.

```cpp
#include <iostream>
#include <string>
using namespace std;

class A {
public:
    void display() { cout << "Display from A" << endl; }
};

class B : public A { };
class C : public A { };
class D : public B, public C { };

int main() {
    D obj;
    // obj.display();     // error: request for member 'display' is ambiguous
    obj.B::display();
    obj.C::display();
    return 0;
}
```

**Output:**

```text
Display from A
Display from A
```

### Q25. What is a virtual base class? (Solution to the Diamond Problem)

**Answer:** A virtual base class is a base class inherited using the `virtual` keyword. When a base class is inherited virtually, only **one shared copy** of it exists in the most derived class, even with multiple inheritance paths. Here B and C inherit `virtual public A`, so `obj.display()` compiles and runs without ambiguity.

```cpp
#include <iostream>
#include <string>
using namespace std;

class A {
public:
    void display() { cout << "Display from A" << endl; }
};

class B : virtual public A { };
class C : virtual public A { };
class D : public B, public C { };

int main() {
    D obj;
    obj.display();     // only one copy of A, so no ambiguity
    return 0;
}
```

**Output:**

```text
Display from A
```
## 6. Polymorphism

### Q26. What is polymorphism and what are its types?

**Answer:** Polymorphism means **"many forms"**. It allows the same function name or operator to behave differently depending on the context, so one interface can have multiple implementations. It has two types:

- **Compile-time (static) polymorphism:** decided by the compiler; achieved with function overloading and operator overloading. Also called early binding.
- **Run-time (dynamic) polymorphism:** decided during execution; achieved with function overriding and virtual functions called through a base class pointer or reference. Also called late binding.

### Q27. Write a program for compile-time polymorphism.

**Answer:** The Calculator class has two functions named `add()` with different parameter lists. For `add(10, 20)` the compiler picks the two-parameter version, and for `add(10, 20, 30)` the three-parameter version.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Calculator {
public:
    int add(int a, int b) {
        return a + b;
    }
    int add(int a, int b, int c) {
        return a + b + c;
    }
};

int main() {
    Calculator calc;
    cout << calc.add(10, 20) << endl;
    cout << calc.add(10, 20, 30) << endl;
    return 0;
}
```

**Output:**

```text
30
60
```

### Q28. Write a program for run-time polymorphism.

**Answer:** Animal has a virtual function `sound()`, which Dog overrides. The pointer `a` is of type `Animal*` but points to a Dog object, so Dog's `sound()` is called at runtime.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Animal {
public:
    virtual void sound() {
        cout << "Animal makes a sound" << endl;
    }
    virtual ~Animal() { }
};

class Dog : public Animal {
public:
    void sound() override {
        cout << "Dog barks" << endl;
    }
};

int main() {
    Animal* a = new Dog();
    a->sound();
    delete a;
    return 0;
}
```

**Output:**

```text
Dog barks
```

### Q29. What is the difference between compile-time and run-time polymorphism?

**Answer:** The key differences are:

| Compile-Time (Static) | Run-Time (Dynamic) |
|---|---|
| Function call is resolved by the compiler | Function call is resolved during execution |
| Also called early binding | Also called late binding |
| Achieved by function overloading and operator overloading | Achieved by function overriding with virtual functions |
| Faster execution | Slightly slower (virtual table lookup) |
| Inheritance not required | Inheritance required |

### Q30. What is function overloading?

**Answer:** Function overloading is compile-time polymorphism in which two or more functions have the **same name but different parameters**. They must differ in the number, type or order of parameters. A different return type alone is **not** enough to overload a function. Below, the compiler picks the right `add()` from the arguments.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Calculator {
public:
    int add(int a, int b) {
        return a + b;
    }
    int add(int a, int b, int c) {
        return a + b + c;
    }
    double add(double a, double b) {
        return a + b;
    }
};

int main() {
    Calculator c;
    cout << c.add(5, 10) << endl;
    cout << c.add(5, 10, 15) << endl;
    cout << c.add(2.5, 3.5) << endl;
    return 0;
}
```

**Output:**

```text
15
30
6
```

### Q31. What is function overriding?

**Answer:** Function overriding is run-time polymorphism in which a derived class provides its own implementation of a function already defined in the base class, with the **same name, parameters and return type**. For the derived version to be called through a base class pointer or reference, the base function must be declared `virtual`. The `override` keyword (C++11) makes the compiler check that the function really overrides a base function.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Animal {
public:
    virtual void sound() {
        cout << "Animal makes a sound" << endl;
    }
    virtual ~Animal() { }
};

class Dog : public Animal {
public:
    void sound() override {
        cout << "Dog barks" << endl;
    }
};

int main() {
    Animal a1;
    a1.sound();          // base version

    Animal* a = new Dog();
    a->sound();          // derived version, chosen at runtime
    delete a;
    return 0;
}
```

**Output:**

```text
Animal makes a sound
Dog barks
```

### Q32. What is the difference between function overloading and function overriding?

**Answer:** The key differences are:

| Function Overloading | Function Overriding |
|---|---|
| A feature of compile-time polymorphism | A feature of run-time polymorphism |
| Occurs within the same class (or scope) | Occurs between a base class and a derived class |
| Same name, different parameters (number, type or order) | Same name, same parameters and same return type |
| Inheritance is not required | Inheritance is required |
| Call is resolved during compilation | Call is resolved at runtime (through a base pointer or reference) |
| Does not use the virtual keyword | Base class function must be virtual for runtime dispatch |
| Example: add(int, int) and add(int, int, int) | Example: Animal::sound() overridden by Dog::sound() |

### Q33. What is a virtual function?

**Answer:** A virtual function is a member function of the base class declared with the `virtual` keyword. When it is called through a base class pointer or reference, the function of the **actual object** runs at runtime. Virtual functions give run-time polymorphism (dynamic binding). Internally the compiler uses a **virtual table (vtable)** to find the correct function.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Animal {
public:
    virtual void sound() {
        cout << "Animal makes sound" << endl;
    }
    virtual ~Animal() { }
};

class Dog : public Animal {
public:
    void sound() override {
        cout << "Dog barks" << endl;
    }
};

class Cat : public Animal {
public:
    void sound() override {
        cout << "Cat meows" << endl;
    }
};

int main() {
    Animal* a1 = new Dog();
    Animal* a2 = new Cat();
    a1->sound();
    a2->sound();
    delete a1;
    delete a2;
    return 0;
}
```

**Output:**

```text
Dog barks
Cat meows
```

### Q34. What is a pure virtual function?

**Answer:** A pure virtual function is a virtual function with no implementation in the base class, declared by writing `= 0`. A class containing at least one pure virtual function becomes an **abstract class**, and objects of it cannot be created. A derived class must implement the pure virtual function; otherwise it also becomes abstract.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Animal {
public:
    virtual void sound() = 0;      // pure virtual function
    virtual ~Animal() { }
};

class Dog : public Animal {
public:
    void sound() override {
        cout << "Dog barks" << endl;
    }
};

int main() {
    // Animal a;    // error: cannot create an object of an abstract class
    Dog d;
    d.sound();
    return 0;
}
```

**Output:**

```text
Dog barks
```

### Q35. What is an abstract class?

**Answer:** An abstract class is a class that contains at least one pure virtual function. It is used as a base class to provide a common interface for derived classes. Objects of an abstract class cannot be created, but **pointers and references** to it can. Shape is abstract because of `area()`; Rectangle implements it, so a 10 x 5 rectangle prints an area of 50.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Shape {
public:
    virtual double area() = 0;
    virtual ~Shape() { }
};

class Rectangle : public Shape {
    double length, width;
public:
    Rectangle(double l, double w) : length(l), width(w) { }
    double area() override {
        return length * width;
    }
};

int main() {
    Shape* s = new Rectangle(10, 5);
    cout << "Area: " << s->area() << endl;
    delete s;
    return 0;
}
```

**Output:**

```text
Area: 50
```

### Q36. What is the difference between an abstract class and an interface?

**Answer:** C++ has no `interface` keyword. An interface is written as a class that has **only** pure virtual functions (and a virtual destructor).

| Abstract class | Interface (in C++) |
|---|---|
| Has at least one pure virtual function | Has only pure virtual functions |
| Can have data members and normal functions with code | Normally has no data members or function bodies |
| Gives partial implementation to derived classes | Gives only a contract that derived classes must fulfil |
| Example: Shape with area() = 0 and a normal print() | Example: Printable with only print() = 0 |

## 7. Constructors and Destructors

### Q37. What is a constructor?

**Answer:** A constructor is a special member function that is called **automatically when an object is created**. It initialises the data members. It has the same name as the class and **no return type, not even void**. If no constructor is written, the compiler provides a default one. Below, `Student()` assigns initial values, and `display()` prints them.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
public:
    string name;
    int age;

    Student() {
        name = "Narendar";
        age = 20;
    }

    void display() {
        cout << "Name: " << name << ", Age: " << age << endl;
    }
};

int main() {
    Student s;        // constructor runs automatically
    s.display();
    return 0;
}
```

**Output:**

```text
Name: Narendar, Age: 20
```

### Q38. What are the types of constructors?

**Answer:**

- **Default constructor:** takes no parameters.
- **Parameterized constructor:** takes one or more parameters.
- **Copy constructor:** creates an object as a copy of another object.

### Q39. What is a default constructor?

**Answer:** A default constructor takes no parameters and is called when an object is created without arguments.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
public:
    Student() {
        cout << "Default constructor called" << endl;
    }
};

int main() {
    Student s;
    return 0;
}
```

**Output:**

```text
Default constructor called
```

### Q40. What is a parameterized constructor?

**Answer:** A parameterized constructor accepts one or more parameters, so each object can be initialised with different values at creation time.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
public:
    string name;
    int age;

    Student(string n, int a) {
        name = n;
        age = a;
    }

    void display() {
        cout << "Name: " << name << ", Age: " << age << endl;
    }
};

int main() {
    Student s1("Narendar", 20);
    Student s2("Ravi", 22);
    s1.display();
    s2.display();
    return 0;
}
```

**Output:**

```text
Name: Narendar, Age: 20
Name: Ravi, Age: 22
```

### Q41. What is a copy constructor?

**Answer:** A copy constructor creates a new object by copying an existing object of the same class. It takes a reference to that object, usually `const ClassName &obj`. The parameter **must be a reference**: passing by value would call the copy constructor again endlessly. It is called when an object is initialised from another object, passed by value, or returned by value. Below, `Student s2 = s1;` calls it.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
public:
    string name;
    int age;

    Student(string n, int a) {
        name = n;
        age = a;
    }

    Student(const Student &obj) {
        name = obj.name;
        age = obj.age;
        cout << "Copy constructor called" << endl;
    }

    void display() {
        cout << "Name: " << name << ", Age: " << age << endl;
    }
};

int main() {
    Student s1("Narendar", 20);
    Student s2 = s1;        // copy constructor
    s1.display();
    s2.display();
    return 0;
}
```

**Output:**

```text
Copy constructor called
Name: Narendar, Age: 20
Name: Narendar, Age: 20
```

### Q42. What is the difference between a shallow copy and a deep copy?

**Answer:** The default copy constructor makes a **shallow copy**: it copies pointer values, so both objects point to the same memory, and deleting one breaks the other. A **deep copy** (a user-written copy constructor) allocates new memory and copies the data, so each object owns its own copy.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Box {
public:
    int* value;

    Box(int v) {
        value = new int(v);
    }

    Box(const Box &other) {             // deep copy
        value = new int(*other.value);
    }

    ~Box() {
        delete value;
    }
};

int main() {
    Box b1(10);
    Box b2 = b1;        // deep copy: b2 gets its own memory
    *b2.value = 99;
    cout << "b1: " << *b1.value << endl;
    cout << "b2: " << *b2.value << endl;
    return 0;
}
```

**Output:**

```text
b1: 10
b2: 99
```

### Q43. What is constructor overloading?

**Answer:** Constructor overloading means a class has multiple constructors with different parameter lists. The compiler chooses one based on the arguments. Below, s1 uses the no-argument constructor, s2 the one with only a name, and s3 the one with a name and an age.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
public:
    string name;
    int age;

    Student() {
        name = "Unknown";
        age = 0;
    }

    Student(string n) {
        name = n;
        age = 0;
    }

    Student(string n, int a) {
        name = n;
        age = a;
    }

    void display() {
        cout << name << ", Age: " << age << endl;
    }
};

int main() {
    Student s1;
    Student s2("Rahul");
    Student s3("Narendar", 20);
    s1.display();
    s2.display();
    s3.display();
    return 0;
}
```

**Output:**

```text
Unknown, Age: 0
Rahul, Age: 0
Narendar, Age: 20
```

### Q44. What is a constructor initializer list?

**Answer:** An initializer list sets data members before the constructor body runs, using `: member(value)`. It is faster than assigning in the body and is **required** for const members, reference members and base classes that have no default constructor.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
    const int rollNo;      // const must be set in the initializer list
    string name;
public:
    Student(int r, string n) : rollNo(r), name(n) { }

    void display() {
        cout << rollNo << " - " << name << endl;
    }
};

int main() {
    Student s(101, "Narendar");
    s.display();
    return 0;
}
```

**Output:**

```text
101 - Narendar
```

### Q45. What is a destructor?

**Answer:** A destructor is a special member function that is called **automatically when an object is destroyed** (goes out of scope or is deleted). It releases resources such as memory, files or network connections. It has the same name as the class preceded by a tilde (`~`), takes no parameters, has no return type, and a class can have only one destructor.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
public:
    Student() {
        cout << "Constructor Called" << endl;
    }
    ~Student() {
        cout << "Destructor Called" << endl;
    }
};

int main() {
    Student s1;
    cout << "Inside main" << endl;
    return 0;
}     // s1 goes out of scope here
```

**Output:**

```text
Constructor Called
Inside main
Destructor Called
```

### Q46. In what order are constructors and destructors called in inheritance?

**Answer:** Constructors run from **base to derived**; destructors run in the reverse order, from **derived to base**.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Base {
public:
    Base()  { cout << "Base constructor" << endl; }
    ~Base() { cout << "Base destructor" << endl; }
};

class Derived : public Base {
public:
    Derived()  { cout << "Derived constructor" << endl; }
    ~Derived() { cout << "Derived destructor" << endl; }
};

int main() {
    Derived d;
    return 0;
}
```

**Output:**

```text
Base constructor
Derived constructor
Derived destructor
Base destructor
```

### Q47. What is a virtual destructor?

**Answer:** A virtual destructor is a destructor declared with `virtual` in the base class. When a derived object is deleted through a base class pointer, it ensures the **derived destructor runs first, followed by the base destructor**. Without it, deleting through a base pointer is undefined behaviour and usually only the base destructor runs, leaking the derived part. Rule: any class with virtual functions should have a virtual destructor.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Base {
public:
    Base() { cout << "Base Constructor" << endl; }
    virtual ~Base() { cout << "Base Destructor" << endl; }
};

class Derived : public Base {
public:
    Derived() { cout << "Derived Constructor" << endl; }
    ~Derived() { cout << "Derived Destructor" << endl; }
};

int main() {
    Base* b = new Derived();
    delete b;
    return 0;
}
```

**Output:**

```text
Base Constructor
Derived Constructor
Derived Destructor
Base Destructor
```

### Q48. What is the difference between a constructor and a destructor?

**Answer:** The key differences are:

| Constructor | Destructor |
|---|---|
| Called automatically when an object is created | Called automatically when an object is destroyed |
| Same name as the class | Same name as the class, preceded by ~ |
| Can take parameters | Cannot take parameters |
| Can be overloaded | Cannot be overloaded (only one per class) |
| Cannot be virtual | Can be virtual (recommended in base classes) |
| Used to initialise data members | Used to release resources |

## 8. Other Important Concepts

### Q49. What is the this pointer?

**Answer:** The `this` pointer is a hidden pointer available in every non-static member function. It holds the address of the object that called the function. It is used to tell data members apart from parameters with the same name, to return the current object (`return *this;`), and to pass the current object as an argument.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
    string name;
    int age;
public:
    Student(string name, int age) {
        this->name = name;    // this->name is the member, name is the parameter
        this->age = age;
    }

    void display() {
        cout << "Name: " << name << ", Age: " << age << endl;
    }
};

int main() {
    Student s("Narendar", 20);
    s.display();
    return 0;
}
```

**Output:**

```text
Name: Narendar, Age: 20
```

### Q50. What is a static data member?

**Answer:** A static data member is **shared by all objects** of a class; only one copy exists in memory. It is declared with `static` inside the class and must be defined outside the class (for example `int Student::count = 0;`). Each new Student increments the shared count, so after three objects it is 3.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
public:
    static int count;
    Student() {
        count++;
    }
};

int Student::count = 0;     // definition outside the class

int main() {
    Student s1, s2, s3;
    cout << "Total students: " << Student::count << endl;
    return 0;
}
```

**Output:**

```text
Total students: 3
```

### Q51. What is a static member function?

**Answer:** A static member function belongs to the class rather than to any object. It can be called with the class name, such as `Student::displayCount()`, without an object. It can access **only static members** because it has no `this` pointer.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
    static int count;
public:
    Student() {
        count++;
    }
    static void displayCount() {
        cout << "Count: " << count << endl;
    }
};

int Student::count = 0;

int main() {
    Student::displayCount();
    Student s1, s2;
    Student::displayCount();
    return 0;
}
```

**Output:**

```text
Count: 0
Count: 2
```

### Q52. What is a friend function?

**Answer:** A friend function is **not a member** of a class but is allowed to access its private and protected members. It is declared inside the class with the `friend` keyword, is called like a normal function, and has no `this` pointer.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
private:
    string name;
    int age;
public:
    Student(string n, int a) {
        name = n;
        age = a;
    }
    friend void display(Student s);
};

void display(Student s) {
    cout << "Name: " << s.name << endl;
    cout << "Age: " << s.age << endl;
}

int main() {
    Student s1("Narendar", 20);
    display(s1);
    return 0;
}
```

**Output:**

```text
Name: Narendar
Age: 20
```

### Q53. What is a friend class?

**Answer:** A friend class is a class whose member functions can all access the private and protected members of another class. Friendship is **granted, not taken**: it is declared inside the class whose members are shared. Friendship is **not inherited and not mutual**.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Student {
private:
    string name;
    int marks;
public:
    Student(string n, int m) {
        name = n;
        marks = m;
    }
    friend class Teacher;
};

class Teacher {
public:
    void display(Student s) {
        cout << "Name: " << s.name << ", Marks: " << s.marks << endl;
    }
};

int main() {
    Student s("Narendar", 92);
    Teacher t;
    t.display(s);
    return 0;
}
```

**Output:**

```text
Name: Narendar, Marks: 92
```

### Q54. What is operator overloading?

**Answer:** Operator overloading lets programmers redefine existing operators (such as +, -, *, ==) for user-defined types, so objects can be used like built-in types. It is a form of compile-time polymorphism. These operators **cannot** be overloaded: `::`, `.`, `.*`, `?:` and `sizeof`. Below, `c1 + c2` calls `c1.operator+(c2)`: (2 + 3i) + (4 + 5i) = 6 + 8i.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Complex {
private:
    int real, imag;
public:
    Complex(int r = 0, int i = 0) {
        real = r;
        imag = i;
    }

    Complex operator+(const Complex &c) const {
        return Complex(real + c.real, imag + c.imag);
    }

    void display() {
        cout << real << " + " << imag << "i" << endl;
    }
};

int main() {
    Complex c1(2, 3), c2(4, 5);
    Complex c3 = c1 + c2;
    c3.display();
    return 0;
}
```

**Output:**

```text
6 + 8i
```

### Q55. How do you overload an operator using a friend function?

**Answer:** A friend operator function is declared inside the class and defined outside it, and it takes **both operands as parameters**. This is useful when the left operand is not an object of the class (for example `5 + c1`) or when both operands should be treated equally.

```cpp
#include <iostream>
#include <string>
using namespace std;

class Complex {
private:
    int real, imag;
public:
    Complex(int r = 0, int i = 0) {
        real = r;
        imag = i;
    }

    friend Complex operator+(const Complex &c1, const Complex &c2);

    void display() {
        cout << real << " + " << imag << "i" << endl;
    }
};

Complex operator+(const Complex &c1, const Complex &c2) {
    return Complex(c1.real + c2.real, c1.imag + c2.imag);
}

int main() {
    Complex c1(2, 3), c2(4, 5);
    Complex c3 = c1 + c2;
    c3.display();

    Complex c4 = 5 + c1;     // works: 5 is converted to Complex(5, 0)
    c4.display();
    return 0;
}
```

**Output:**

```text
6 + 8i
7 + 3i
```

### Q56. What is exception handling?

**Answer:** Exception handling handles runtime errors so the program does not terminate unexpectedly. It separates normal logic from error-handling code using three keywords: `try` (code that may cause an exception), `throw` (raises an exception) and `catch` (handles it). `catch(...)` catches any type of exception. If the entered age is less than 18, the age is thrown and the catch block prints an error; otherwise "Eligible to Vote" is printed.

```cpp
#include <iostream>
#include <string>
using namespace std;

int main() {
    int age;
    cout << "Enter age: ";
    cin >> age;

    try {
        if (age < 18)
            throw age;
        cout << "Eligible to Vote" << endl;
    }
    catch (int a) {
        cout << "Not eligible: age " << a << " is below 18" << endl;
    }

    return 0;
}
```

**Output (age 20 entered):**

```text
Enter age: 20
Eligible to Vote
```

**Output (age 15 entered):**

```text
Enter age: 15
Not eligible: age 15 is below 18
```

### Q57. How do you use multiple catch blocks and standard exceptions?

**Answer:** A try block can have several catch blocks; the first one that matches the thrown type runs. Standard exceptions such as `invalid_argument` and `runtime_error` come from `<stdexcept>` and carry a message read with `what()`.

```cpp
#include <iostream>
#include <stdexcept>
using namespace std;

double divide(int a, int b) {
    if (b == 0)
        throw runtime_error("Division by zero");
    return (double)a / b;
}

int main() {
    try {
        cout << divide(10, 4) << endl;
        cout << divide(5, 0) << endl;
    }
    catch (const invalid_argument &e) {
        cout << "Invalid argument: " << e.what() << endl;
    }
    catch (const runtime_error &e) {
        cout << "Runtime error: " << e.what() << endl;
    }
    catch (...) {
        cout << "Unknown error" << endl;
    }
    return 0;
}
```

**Output:**

```text
2.5
Runtime error: Division by zero
```

## 9. Quick Revision

### Q58. Give a quick revision of the main OOP points.

**Answer:**

- A class is a blueprint; an object is an instance of it.
- Class members are private by default; struct members are public by default.
- Encapsulation = data + functions in one unit, with data hiding.
- Abstraction = show what, hide how.
- Inheritance = reuse of a base class; 5 types: single, multiple, multilevel, hierarchical, hybrid.
- The diamond problem is solved with virtual base classes.
- Polymorphism: compile-time (overloading) and run-time (virtual functions + overriding).
- A class with a pure virtual function is abstract and cannot be instantiated.
- Constructors cannot be virtual; base class destructors should be virtual.
- Static members belong to the class; friend functions can access private members.

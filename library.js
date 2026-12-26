const engineeringLibrary = [
  {
    subject: "C Programming",
    topic: "Introduction to C",
    type: "5-mark answer",
    content: `C is a general-purpose, procedural programming language developed by Dennis Ritchie at Bell Laboratories.

Features:
1. Simple and efficient.
2. Portable across different systems.
3. Supports structured programming.
4. Provides pointers and memory management.
5. Contains a rich set of operators and library functions.

Applications: Operating systems, embedded systems and application software.`
  },
  {
    subject: "C Programming",
    topic: "Data Types in C",
    type: "5-mark answer",
    content: `Data types specify the type of data a variable can store.

Main types:
1. int – stores integers.
2. float – stores decimal numbers.
3. double – stores double-precision decimal numbers.
4. char – stores a character.
5. void – represents no value.

Example:
int age = 18;
float marks = 85.5;
char grade = 'A';`
  },
  {
    subject: "Engineering Physics",
    topic: "Newton's Second Law",
    type: "5-mark answer",
    content: `Newton's Second Law states that the rate of change of momentum is directly proportional to the applied force and occurs in the direction of that force.

For constant mass:
F = ma

Where:
F = Force in newtons (N)
m = Mass in kilograms (kg)
a = Acceleration in m/s²

Application: Calculating the force required to accelerate a vehicle.`
  },
  {
    subject: "Basic Electrical Engineering",
    topic: "Ohm's Law",
    type: "5-mark answer",
    content: `Ohm's Law states that the current flowing through a conductor is directly proportional to the potential difference across it, provided temperature and other physical conditions remain constant.

Formula:
V = IR

Where:
V = Voltage (volts)
I = Current (amperes)
R = Resistance (ohms)

Application: Calculating voltage, current and resistance in electrical circuits.`
  },
  {
    subject: "Engineering Mathematics",
    topic: "Differentiation",
    type: "Quick revision",
    content: `Differentiation measures the rate of change of a function with respect to a variable.

Important formulas:
1. d/dx(xⁿ) = nxⁿ⁻¹
2. d/dx(sin x) = cos x
3. d/dx(cos x) = -sin x
4. d/dx(eˣ) = eˣ
5. d/dx(ln x) = 1/x

Example:
If y = x³, then dy/dx = 3x².`
  },
  {
    subject: "Python Programming",
    topic: "Python Features",
    type: "5-mark answer",
    content: `Python is a high-level, interpreted, general-purpose programming language.

Features:
1. Simple and readable syntax.
2. Interpreted language.
3. Supports object-oriented programming.
4. Large standard library.
5. Cross-platform support.

Applications: AI, machine learning, web development, automation and data science.`
  }
];

window.engineeringLibrary = engineeringLibrary;
// ERANNA AI - ENGINEERING DIAGRAM FILTERS

document.addEventListener("DOMContentLoaded", function () {

  const branch = document.getElementById("diagramBranch");
  const year = document.getElementById("diagramYear");
  const semester = document.getElementById("diagramSemester");
  const search = document.getElementById("diagramSearch");

  if (!branch || !year || !semester || !search) return;

  function filterDiagrams() {
    const selectedBranch = branch.value.toLowerCase();
    const selectedYear = year.value.toLowerCase();
    const selectedSemester = semester.value.toLowerCase();
    const searchText = search.value.toLowerCase();

    const diagrams = document.querySelectorAll(
      "#diagrams .diagram-box, #diagrams .diagram-card"
    );

    diagrams.forEach(function (diagram) {
   const heading = diagram.previousElementSibling
  ? diagram.previousElementSibling.textContent
  : "";

const content = (heading + " " + diagram.textContent).toLowerCase();

      const matchesSearch = content.includes(searchText);

      const matchesBranch =
        !selectedBranch || content.includes(selectedBranch);

      const matchesYear =
        !selectedYear || content.includes(selectedYear);

      const matchesSemester =
        !selectedSemester || content.includes(selectedSemester);

      diagram.style.display =
        matchesSearch && matchesBranch &&
        matchesYear && matchesSemester
          ? ""
          : "none";
    });
  }

  branch.addEventListener("change", filterDiagrams);
  year.addEventListener("change", filterDiagrams);
  semester.addEventListener("change", filterDiagrams);
  search.addEventListener("input", filterDiagrams);

});

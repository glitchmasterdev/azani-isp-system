# AZANI INTERNET SERVICE PROVIDER (ISP) INFORMATION SYSTEM
## Object-Oriented Programming II (SCO200) - Project Submission

---

### 📌 QUICK START (FOR IMMEDIATE EVALUATION)

You can run the application directly using the standalone executable JAR or the provided launchers:

1. **Option A (Direct Executable JAR):**
   - Double-click **`AzaniISP.jar`**
   - Or run from terminal:
     ```bash
     java -jar AzaniISP.jar
     ```

2. **Option B (Windows 1-Click Launchers):**
   - Double-click **`Run_Azani_ISP.vbs`** (launches directly and silently without a black CMD window)
   - Or double-click **`Run_Azani_ISP.bat`**

*Note: The system automatically self-seeds an embedded H2 database (`~/.azani_isp/azani_isp_db`) with sample institutions, infrastructure assessments, bandwidth packages, and bills on first launch. No external database setup is required to evaluate!*

---

### 📂 DIRECTORY STRUCTURE & CODE NAVIGATION

| Folder / File | Description |
|---|---|
| **`AzaniISP.jar`** | **The file to share with the lecturer** — fully compiled, self-contained executable JAR |
| **`Run_Azani_ISP.bat`** | Windows batch launcher |
| **`Run_Azani_ISP.vbs`** | Windows silent script launcher (no console window) |
| **`pom.xml`** | Standard Maven project configuration (Java 17+, Maven 3.8+) |
| **`db.properties`** | Database connectivity configuration (H2 / PostgreSQL / Supabase) |
| **`requirements/`** | **Assignment specifications and complete reports** |
| ├── `Assignment_Requirements.pdf` | Original assignment problem statement and requirements |
| ├── `Project_Creation_Steps.md` | Step-by-step engineering breakdown (UI, DB, Logic, Interconnectivity) |
| └── `Project_Creation_Report.md` | Full event log, verification report, and design decisions |
| **`src/main/java/`** | **Raw Java Source Code** (see breakdown below) |
| **`src/main/resources/`** | Database schema scripts (`schema.sql`, `sample_data.sql`, `supabase_schema.sql`) |
| **`src/test/java/`** | Automated unit tests covering all computation rules |
| **`db/`** | Standalone SQL schema and seed files |
| **`.vscode/`** | Pre-configured workspace settings for VS Code |

---

### 🔍 RAW CODE MAPPING (WHERE TO FIND EVERYTHING)

#### 1. User Interface (UI)
📁 Path: `src/main/java/com/azani/isp/ui/`
- **`MainWindow.java`** — Complete Modern SaaS Web-Dashboard Swing GUI (sidebar navigation, responsive CardLayout, stat badges, tables, registration form, site assessment, billing, payment processing, and analytics).
- **`UITheme.java`** — Centralized design system (Navy `#0F2A4A`, Bright Blue `#1D4ED8`, Green `#15803D`, Orange `#F97316`, Segoe UI typography, custom-rendered rounded buttons, and padded cards).
- **`CLIApp.java`** — Interactive command-line interface with formatted terminal tables.

#### 2. Business Logic & Calculations
📁 Path: `src/main/java/com/azani/isp/service/`
- **`ComputationService.java`** — Core business rules engine:
  - Registration fees (KSh 8,500 base vs KSh 2,500 for low-budget/primary)
  - Installation cost calculation: `(PCs × 40,000) + (LAN Nodes × Tier Cost) + Base Fee`
  - Bandwidth package pricing (5, 10, 20, 25, 50, 100 Mbps)
  - 10% discount on upgraded subscriptions
  - 15% overdue late penalty calculation
  - Reconnection fee calculation (KSh 1,000)
- **`BillingService.java`** — Bill generation, overdue status detection, invoice processing.
- **`PaymentService.java`** — Payment recording, receipt generation, balance reconciliation.
- **`InstitutionService.java`** — Institution lifecycle management & CRUD.
- **`InfrastructureService.java`** — Hardware, PC requirements, and LAN topology assessments.
- **`ReportService.java`** — Aggregate reporting and category-based financial summaries.

#### 3. Database Connectivity & Data Access (DAO)
📁 Path: `src/main/java/com/azani/isp/dao/`
- **`DatabaseManager.java`** — Singleton connection pool supporting H2 file persistence and PostgreSQL / Supabase, with automatic schema initialization and non-destructive data seeding.
- **`InstitutionDAO.java`** — CRUD operations for institutions and contact persons.
- **`InfrastructureDAO.java`** — CRUD for site readiness, PC allocations, and LAN nodes.
- **`BillingDAO.java`** — Subscriptions, bills, overdue tracking.
- **`PaymentDAO.java`** — Payment audit log, transaction capture.

#### 4. OOP Domain Models & Factory Pattern
📁 Path: `src/main/java/com/azani/isp/model/` & `src/main/java/com/azani/isp/factory/`
- **`Institution.java`** — Abstract base class enforcing OOP encapsulation and polymorphism.
- **`PrimarySchool.java`**, **`JuniorSchool.java`**, **`SeniorSchool.java`**, **`College.java`** — Concrete subclasses implementing category-specific business behavior.
- **`InstitutionFactory.java`** — Factory design pattern for instantiating the correct subclass dynamically.
- **`InstitutionCategory.java`**, **`InstitutionStatus.java`** — Enumerations for type safety.
- **`Subscription.java`**, **`InfrastructureRequirement.java`**, **`Bill.java`**, **`Payment.java`**, **`ContactPerson.java`** — Domain entities.

---

### 💻 HOW TO RUN FROM SOURCE (VS CODE / IDE)

#### In VS Code:
1. Open the folder `C:\Users\Hp\Desktop\OOP2\Azani_ISP` in VS Code (`File > Open Folder...`).
2. Ensure the **Extension Pack for Java** is installed.
3. Open `src/main/java/com/azani/isp/Main.java` and click **Run** (or press `F5`).

#### From Terminal / Maven:
```bash
# Run GUI Application
mvn compile exec:java

# Run CLI Mode
mvn compile exec:java -Dexec.args="--cli"

# Run Automated Test Suite (All 9 Unit Tests)
mvn test

# Package Standalone JAR
mvn clean package -DskipTests
```

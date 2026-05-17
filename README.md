# 🇵🇰 HRMS Pakistan — Secure Multi-Tenant HR Software

> Pakistan's first secure, affordable HRMS built for local compliance and data privacy.

---

## 📁 Project Structure

```
e:\HRMS\
├── src\                          # Frontend application
│   ├── index.html                # Main SPA entry point
│   ├── css\
│   │   └── styles.css            # Dark-mode glassmorphism UI styles
│   └── js\
│       └── app.js                # Supabase-connected JS logic
│
├── docs\                         # Architecture blueprints
│   ├── supabase_architecture.md  # DB schema + RLS SQL scripts
│   ├── payroll_logic_pakistan.md # FBR Tax & EOBI calculations
│   └── bubble_architecture.md    # Bubble.io frontend guide
│
├── .env                          # ⚠️ Secret API keys (DO NOT COMMIT)
├── .env.example                  # ✅ Safe template for new developers
├── .gitignore                    # Files excluded from Git
├── requirements.txt              # Python backend dependencies
└── README.md                     # You are here!
```

---

## 🚀 Quick Start

### 1. Set Up Supabase

1. Create a project at [supabase.com](https://supabase.com) (Singapore region recommended for Pakistan).
2. Go to **SQL Editor** and paste the full SQL from `docs/supabase_architecture.md`.
3. Go to **Settings → API** and copy your **Project URL** and **Anon Key**.

### 2. Configure Environment Variables

```bash
# Windows
copy .env.example .env

# Then open .env and fill in your Supabase credentials
```

### 3. Launch the Frontend

Simply open `src/index.html` in your browser. No build step required!

> **Tip:** Use [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer) in VS Code for auto-reload on save.

### 4. (Optional) Run Python Backend

If you plan to use the FastAPI layer for payroll Edge Functions:

```bash
# Create a virtual environment
python -m venv venv
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run the development server
uvicorn main:app --reload --port 5500
```

---

## 🔑 Key Modules

| Module                     | Description                                   |
| -------------------------- | --------------------------------------------- |
| **Multi-Tenant Dashboard** | Company-isolated views via Supabase RLS       |
| **Employee Management**    | Add/edit employees, encrypted CNIC storage    |
| **Attendance System**      | Real-time check-in/out with timestamps        |
| **Payroll & Tax**          | FBR Income Tax slabs + EOBI auto-calculations |
| **Document Management**    | Supabase Storage for secure file uploads      |
| **Training Module**        | Video uploads with progress tracking          |
| **Audit Log**              | Track all changes for compliance              |

---

## 🔐 Security Architecture

- **Row Level Security (RLS):** Enforced at Supabase level — Company A can never access Company B's data, even if the frontend is bypassed.
- **CNIC Encryption:** Sensitive CNIC numbers are AES-encrypted _before_ being sent to Supabase.
- **JWT Auth:** Every API request carries the user's Supabase session token, which automatically triggers RLS policies.

---

## 🧾 Pakistan-Specific Compliance

- **FBR Income Tax:** Auto-calculated based on latest annual slab rates.
- **EOBI:** 1% employee + 5% employer contributions based on minimum wage cap.
- **Pro-Rata Salary:** Deductions calculated based on actual attendance.

For detailed logic, see `docs/payroll_logic_pakistan.md`.

---

## 📦 Tech Stack

| Layer            | Technology                            |
| ---------------- | ------------------------------------- |
| Frontend         | HTML, CSS (Glassmorphism), Vanilla JS |
| Database         | Supabase (PostgreSQL)                 |
| Storage          | Supabase Storage Buckets              |
| Auth             | Supabase Auth (JWT)                   |
| Security         | Row Level Security (RLS)              |
| Optional Backend | Python + FastAPI + Uvicorn            |

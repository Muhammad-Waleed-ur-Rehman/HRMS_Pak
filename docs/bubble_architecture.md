# Bubble.io Frontend Architecture & Workflows

## 1. Prerequisites (external to Bubble)
**Supabase project**
Make sure you already have a Supabase project with:
- The database schema (tables like `employee_details`, `attendance`, `payslips`, etc.)
- Row Level Security (RLS) policies applied
- Storage buckets (for MP4 training videos)
- Your anon key and project URL handy

**User authentication strategy**
If you haven’t already, decide which Supabase Auth method you’ll use (email/password, magic link, etc.). You’ll need the auth configuration active on Supabase.

**Encryption plugin choice (optional for CNIC)**
If you plan to encrypt the CNIC before storing, pick a Bubble plugin for AES encryption (e.g., “AES Encrypt/Decrypt”) and have it installed.

## 2. Bubble app setup (one-time configuration)
**Plugins to install:**
- API Connector (official Bubble plugin)
- Supabase Auth (community plugin) – or you can use API Connector manually, but a dedicated auth plugin saves time
- Browser Storage (or similar) to store the Supabase JWT
- Any encryption plugin (if you’re handling CNIC encryption on the frontend)

**Google Fonts** – add “Inter” or “Outfit” from the Settings > SEO/metatags

**Supabase API configuration in the API Connector:**
- Add a new API named “Supabase”
- Set the shared headers:
  - `apikey`: your Supabase anon key
  - `Authorization`: `Bearer [dynamic token]` (you’ll bind this from the stored token)

**Define all the calls you need:**
- `GET` employees → `/rest/v1/employee_details?select=*`
- `POST` attendance → `/rest/v1/attendance`
- `GET` payslips → `/rest/v1/payslips?select=*`
- `POST` users (for adding employees) → `/rest/v1/users`
*(Add any other calls for updating, deleting, or fetching training videos)*

## 3. Authentication flow (build this)
**Login/Signup page**
Create a page with email/password inputs and call the Supabase Auth plugin’s sign‑in/sign‑up actions.

**Store the token**
After successful login, save the returned `access_token` to Browser Storage or a temporary state (e.g., a custom state on the User object).

**Attach token to API calls**
In each API Connector call, make the Authorization header dynamic using the stored token (e.g., `Bearer [stored token]`).

**Redirect to dashboard**
Once authenticated, send users to the `admin_dashboard` page.

## 4. Frontend pages & UI (the dashboard)
**Page structure:**
- Create a single `admin_dashboard` page (set it as the index after login).
- Left sidebar with repeating group or static icons for each module (Dashboard, Employees, Attendance, Payroll, Training, Settings).
- Main content area – use a group for each module, and show/hide them based on a URL parameter like `?tab=employees`.

**Module groups to build:**
- **Employees group (`tab=employees`)**
  - Repeating group for employee list
  - Popup form for adding an employee (fields: name, department, designation, CNIC)
  - Workflow to encrypt CNIC (if needed) and call the POST users Supabase endpoint
- **Attendance group (`tab=attendance`)**
  - HR view: data table showing today’s records from attendance
  - Employee view: “Check‑In” / “Check‑Out” button
  - Workflow that sends current datetime to the POST attendance endpoint
- **Payroll group (`tab=payroll`)**
  - Month/Year dropdown
  - Table that fetches from payslips
  - “Run Payroll” button that either triggers a Supabase Edge Function or a Bubble backend workflow (if you plan to handle calculations client-side, you’ll need to build the math logic)
- **Training group (`tab=training`)**
  - Video player element (Bubble native)
  - Upload button for MP4s to Supabase Storage (this requires direct API calls to Supabase Storage API – you’ll need additional API Connector entries for uploads and fetching public URLs)
  - Progress bar

*Important: For storing MP4s, you’ll need to set up file uploads via Bubble’s file uploader and then manually POST to Supabase Storage using the API Connector (this is the trickiest part). Alternatively, upload directly from your computer into the Supabase dashboard and just link the URLs, but for dynamic use you’ll want an integrated upload flow.*

## 5. UI styling (optional but recommended)
**Implement the design guidelines you mentioned:**
- Set page background to `#F9FAFB`, sidebar to `#1E1B4B`, cards to white with shadow `0px 4px 6px rgba(0,0,0,0.05)` and border-radius `8‑12px`.
- Apply Google Font “Inter” or “Outfit” to all text elements.
- Create reusable empty state groups with a placeholder illustration and a CTA (e.g., “Add your first employee”).
- Add hover effects (opacity or color changes) on buttons using Bubble’s conditional formatting.
- Use smooth transitions (e.g., fade) when showing/hiding groups.

## 6. Testing & validation
- **Test RLS** – log in as different users (e.g., HR vs. regular employee) and verify that each sees only the data they’re permitted to see.
- **Token expiry** – handle token refresh if needed (Supabase Auth plugin usually does this automatically).
- **Edge cases** – empty states, error handling from API calls (show error messages if a call fails).

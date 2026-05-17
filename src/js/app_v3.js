/**
 * HRMS Pakistan - Vanilla JS Frontend Logic
 */
try {
    // 1. INITIALIZE SUPABASE CLIENT
    const SUPABASE_URL = 'https://lgqbyvxprxbodpbdofsk.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_odIl31sVwnIVtKY-B15Cfw_UiydXH07';

    if (!window.supabase) {
        throw new Error("Supabase CDN failed to load. Please check your internet connection or ad-blocker.");
    }

    const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    // State Variables
    let currentUser = null;
    let currentCompany = null;

    // DOM Elements
    const authOverlay = document.getElementById('authOverlay');
    const loginForm = document.getElementById('loginForm');
    const logoutBtn = document.getElementById('logoutBtn');
    const navLinks = document.querySelectorAll('.nav-links li');
    const views = document.querySelectorAll('.view');
    const userNameEl = document.getElementById('userName');
    const companyNameEl = document.getElementById('companyName');

    const MOCK_ATTENDANCE = [
        { name: "Ali Raza", dept: "Engineering", time: "08:55 AM", status: "Present" },
        { name: "Fatima Noor", dept: "HR", time: "09:05 AM", status: "Late" }
    ];

    const MOCK_EMPLOYEES = [
        { name: "Ali Raza", dept: "Engineering", role: "Software Engineer" }
    ];

    async function init() {
        setupNavigation();
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) console.error("Session error:", error);

        if (session) {
            currentUser = session.user;
            if(authOverlay) authOverlay.style.display = 'none';
            await fetchRealDataFromSupabase();
        } else {
            console.warn("No active session. User must log in.");
            if(authOverlay) authOverlay.style.display = 'flex'; // SHOW LOGIN BOX
        }
    }

    function setupNavigation() {
        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                navLinks.forEach(n => n.classList.remove('active'));
                views.forEach(v => v.classList.remove('active'));
                link.classList.add('active');
                const tabName = link.getAttribute('data-tab');
                const viewToShow = document.getElementById(`view-${tabName}`);
                if (viewToShow) viewToShow.classList.add('active');
            });
        });
    }

    if(loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const { data, error } = await supabase.auth.signInWithPassword({ email, password });
            
            if (error) {
                alert("Login failed: " + error.message);
            } else {
                currentUser = data.user;
                authOverlay.style.display = 'none';
                await fetchRealDataFromSupabase();
            }
        });
    }

    if(logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            await supabase.auth.signOut();
            location.reload();
        });
    }

    async function fetchRealDataFromSupabase() {
        try {
            const { data: profileData, error: profileError } = await supabase
                .from('users')
                .select('first_name, last_name, company_id, companies(name)')
                .eq('id', currentUser.id)
                .single();
                
            if (profileError) throw profileError;

            if (profileData) {
                if(userNameEl) userNameEl.textContent = `${profileData.first_name} ${profileData.last_name}`;
                if(companyNameEl) companyNameEl.textContent = profileData.companies?.name || "Company";
                currentCompany = profileData.company_id;
                
                await fetchDashboardAttendance();
                await fetchEmployeesList();
                await updateDashboardStats();
                await fetchDetailedAttendance();
                await fetchPayslips();
                await fetchTrainingVideos();
            }
        } catch (error) {
            console.error("Live fetch error", error);
            populateMockData(); 
        }
    }

    async function fetchDashboardAttendance() {
        const { data, error } = await supabase.from('attendance').select(`check_in, status, users(first_name, last_name, employee_details(department))`).order('check_in', { ascending: false }).limit(5);
        if (data) {
            const formatted = data.map(a => ({
                name: `${a.users?.first_name} ${a.users?.last_name}`,
                dept: a.users?.employee_details?.[0]?.department || 'N/A',
                time: new Date(a.check_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
                status: a.status
            }));
            renderAttendanceTable(formatted);
        }
    }

    async function fetchEmployeesList() {
        const { data } = await supabase.from('users').select(`first_name, last_name, employee_details(department, designation)`);
        if (data) {
            const formatted = data.map(e => ({
                name: `${e.first_name} ${e.last_name}`,
                dept: e.employee_details?.[0]?.department || 'N/A',
                role: e.employee_details?.[0]?.designation || 'N/A'
            }));
            renderEmployeesGrid(formatted);
        }
    }

    async function fetchDetailedAttendance() {
        const tbody = document.getElementById('detailedAttendanceTableBody');
        if (!tbody) return;
        
        try {
            const { data, error } = await supabase
                .from('attendance')
                .select(`
                    check_in, 
                    check_out,
                    date,
                    status, 
                    users(first_name, last_name, employee_details(department))
                `)
                .order('date', { ascending: false })
                .order('check_in', { ascending: false });
                
            if (data) {
                tbody.innerHTML = '';
                data.forEach(a => {
                    const tr = document.createElement('tr');
                    const firstName = a.users?.first_name || 'Employee';
                    const lastName = a.users?.last_name || '';
                    const dept = a.users?.employee_details?.[0]?.department || 'N/A';
                    const dateStr = a.date || 'N/A';
                    const checkInStr = a.check_in ? new Date(a.check_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--';
                    const checkOutStr = a.check_out ? new Date(a.check_out).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--';
                    
                    let badgeClass = 'status-badge status-present';
                    if (a.status === 'Late') badgeClass = 'status-badge status-late';
                    else if (a.status === 'Absent') badgeClass = 'status-badge status-absent';
                    
                    tr.innerHTML = `
                        <td>
                            <div style="display:flex; align-items:center; gap:12px;">
                                <div class="avatar" style="width:32px; height:32px; font-size:12px;">
                                    ${firstName.charAt(0)}
                                </div>
                                ${firstName} ${lastName}
                            </div>
                        </td>
                        <td>${dept}</td>
                        <td>${dateStr}</td>
                        <td>${checkInStr}</td>
                        <td>${checkOutStr}</td>
                        <td><span class="${badgeClass}">${a.status || 'Present'}</span></td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        } catch (err) {
            console.error("Error fetching detailed attendance:", err);
        }
    }

    async function updateDashboardStats() {
        try {
            const todayStr = new Date().toISOString().split('T')[0];
            
            // 1. Total Employees
            const { data: employees } = await supabase.from('users').select('id');
            if (employees) {
                const totalEmployeesEl = document.getElementById('totalEmployees');
                if (totalEmployeesEl) totalEmployeesEl.textContent = employees.length;
            }
            
            // 2. Present Today
            const { data: attendance } = await supabase.from('attendance').select('id').eq('date', todayStr);
            if (attendance) {
                const presentTodayEl = document.getElementById('presentToday');
                if (presentTodayEl) presentTodayEl.textContent = attendance.length;
            }
            
            // 3. On Leave
            const { data: leaves } = await supabase
                .from('leaves')
                .select('id')
                .eq('status', 'Approved')
                .lte('start_date', todayStr)
                .gte('end_date', todayStr);
            
            const onLeaveEl = document.getElementById('onLeave');
            if (onLeaveEl) onLeaveEl.textContent = leaves ? leaves.length : 0;
            
        } catch (err) {
            console.error("Error updating dashboard stats:", err);
        }
    }

    function formatMonthYear(monthYearStr) {
        if (!monthYearStr) return 'N/A';
        if (monthYearStr.includes('-')) {
            const [year, month] = monthYearStr.split('-');
            const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            const monthIndex = parseInt(month, 10) - 1;
            if (monthIndex >= 0 && monthIndex < 12) {
                return `${monthNames[monthIndex]} ${year}`;
            }
        }
        return monthYearStr;
    }

    async function fetchPayslips() {
        const { data } = await supabase.from('payslips').select(`month_year, base_salary, tax_deduction, eobi_deduction, net_salary, users(first_name, last_name)`).order('created_at', { ascending: false });
        if (data) renderPayslipsTable(data);
    }

    async function fetchTrainingVideos() {
        const trainingGrid = document.getElementById('trainingGrid');
        if (!trainingGrid) return;

        try {
            // List files in training_videos bucket
            const { data: files, error } = await supabase.storage
                .from('training_videos')
                .list('', { limit: 100, sortBy: { column: 'name', order: 'asc' } });

            if (error) throw error;

            if (!files || files.length === 0) {
                trainingGrid.innerHTML = `
                    <div class="glass" style="padding: 30px; border-radius: 12px; text-align: center; grid-column: 1 / -1;">
                        <i class="fa-solid fa-video-slash" style="font-size: 40px; color: var(--text-muted); margin-bottom: 15px;"></i>
                        <h3>No training videos uploaded yet</h3>
                        <p style="color: var(--text-muted); font-size: 13px;">HR managers can upload MP4 videos using the button above.</p>
                    </div>`;
                return;
            }

            trainingGrid.innerHTML = '';
            for (const file of files) {
                if (file.name === '.emptyFolderPlaceholder') continue;

                // Create a temporary signed URL for secure streaming (valid for 1 hour)
                const { data: signedData, error: urlError } = await supabase.storage
                    .from('training_videos')
                    .createSignedUrl(file.name, 3600);

                if (urlError) continue;

                const card = document.createElement('div');
                card.className = 'glass';
                card.style.padding = '20px';
                card.style.borderRadius = '12px';
                card.style.display = 'flex';
                card.style.flexDirection = 'column';
                card.style.gap = '15px';

                // Human-friendly title
                const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");

                card.innerHTML = `
                    <video src="${signedData.signedUrl}" controls style="width: 100%; border-radius: 8px; background: #000; height: 180px;"></video>
                    <div style="display: flex; flex-direction: column; gap: 5px;">
                        <h3 style="margin: 0; font-size: 16px;">${cleanName}</h3>
                        <span style="font-size: 12px; color: var(--text-muted);">Format: ${file.metadata?.mimetype || 'Video'} • Size: ${(file.metadata?.size / (1024 * 1024)).toFixed(2)} MB</span>
                    </div>
                `;
                trainingGrid.appendChild(card);
            }
        } catch (e) {
            console.error("Error loading videos:", e);
            trainingGrid.innerHTML = `
                <div class="glass" style="padding: 20px; border-radius: 12px; text-align: center; grid-column: 1 / -1; color: #ef4444;">
                    <i class="fa-solid fa-triangle-exclamation" style="font-size: 30px; margin-bottom: 10px;"></i>
                    <p>Failed to load training videos. Ensure the storage bucket has RLS enabled correctly.</p>
                </div>`;
        }
    }

    function renderAttendanceTable(data) {
        const tbody = document.getElementById('attendanceTableBody');
        if(!tbody) return;
        tbody.innerHTML = '';
        data.forEach(record => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>${record.name}</td><td>${record.dept}</td><td>${record.time}</td><td>${record.status}</td>`;
            tbody.appendChild(tr);
        });
    }

    function renderEmployeesGrid(data) {
        const grid = document.getElementById('employeesGrid');
        if(!grid) return;
        grid.innerHTML = '';
        data.forEach(emp => {
            const div = document.createElement('div');
            div.className = 'employee-card glass';
            div.dataset.dept = emp.dept || '';
            div.innerHTML = `
                <div class="avatar">${emp.name.charAt(0)}</div>
                <h3>${emp.name}</h3>
                <p>${emp.role}</p>
                <div style="font-size:12px; color:var(--text-muted); background:var(--hover-bg); padding:4px 8px; border-radius:12px; display:inline-block;">
                    ${emp.dept || 'N/A'}
                </div>
            `;
            grid.appendChild(div);
        });
    }

    function populateMockData() {
    renderAttendanceTable(MOCK_ATTENDANCE);
    renderEmployeesGrid(MOCK_EMPLOYEES);
}
function renderPayslipsTable(data) {
    const tbody = document.getElementById('payrollTableBody');
    if(!tbody) return;
    tbody.innerHTML = '';
    
    let totalGross = 0;
    let totalTax = 0;
    let totalNet = 0;
    
    data.forEach(record => {
        const tr = document.createElement('tr');
        const firstName = record.users?.first_name || 'Employee';
        const lastName = record.users?.last_name || '';
        const basicVal = parseFloat(record.base_salary || 0);
        const taxVal = parseFloat(record.tax_deduction || 0);
        const otherVal = parseFloat(record.eobi_deduction || 0);
        const netVal = parseFloat(record.net_salary || 0);
        
        totalGross += basicVal;
        totalTax += taxVal;
        totalNet += netVal;

        const basic = basicVal.toLocaleString();
        const tax = taxVal.toLocaleString();
        const other = otherVal.toLocaleString();
        const net = netVal.toLocaleString();

        tr.innerHTML = `
            <td>
                <div style="display:flex; align-items:center; gap:12px;">
                    <div class="avatar" style="width:32px; height:32px; font-size:12px;">
                        ${firstName.charAt(0)}
                    </div>
                    ${firstName} ${lastName}
                </div>
            </td>
            <td>${formatMonthYear(record.month_year)}</td>
            <td>PKR ${basic}</td>
            <td style="color: #ef4444;">PKR ${tax}</td>
            <td style="color: #ef4444;">PKR ${other}</td>
            <td style="color: #22c55e; font-weight: bold;">PKR ${net}</td>
        `;
        tbody.appendChild(tr);
    });
    
    // Render dynamic payroll aggregated summary cards
    const summaryGrossEl = document.getElementById('summaryGross');
    const summaryTaxEl = document.getElementById('summaryTax');
    const summaryNetEl = document.getElementById('summaryNet');
    
    if (summaryGrossEl) summaryGrossEl.textContent = `PKR ${totalGross.toLocaleString()}`;
    if (summaryTaxEl) summaryTaxEl.textContent = `PKR ${totalTax.toLocaleString()}`;
    if (summaryNetEl) summaryNetEl.textContent = `PKR ${totalNet.toLocaleString()}`;
}


    const checkInBtn = document.getElementById('checkInBtn');
    if (checkInBtn) {
        checkInBtn.addEventListener('click', async () => {
            if (!currentUser) return alert("Please login first.");
            checkInBtn.innerHTML = 'Checking In...';
            
            const now = new Date();
            const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
            
            const { error } = await supabase.from('attendance').insert({
                user_id: currentUser.id, 
                company_id: currentCompany, 
                date: dateStr,
                check_in: now.toISOString(), 
                status: 'Present'
            });
            
            if (error) {
                if (error.message.includes("attendance_user_id_date_key")) {
                    alert("You have already checked in today! (Only one check-in allowed per day)");
                } else {
                    alert("Error: " + error.message);
                }
                checkInBtn.innerHTML = '<i class="fa-solid fa-fingerprint"></i> Check In Now';
            } else { 
                alert("Checked in successfully!"); 
                checkInBtn.innerHTML = '<i class="fa-solid fa-check"></i> Checked In';
                checkInBtn.style.background = '#22c55e';
                await fetchDashboardAttendance(); 
                await updateDashboardStats();
                await fetchDetailedAttendance();
            }
        });
    }

    const addEmployeeBtn = document.getElementById('addEmployeeBtn');
    const addEmployeeModal = document.getElementById('addEmployeeModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const addEmployeeForm = document.getElementById('addEmployeeForm');
    
    if (addEmployeeBtn && addEmployeeModal) {
        addEmployeeBtn.addEventListener('click', () => { addEmployeeModal.style.display = 'flex'; });
    }
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', () => { 
            addEmployeeModal.style.display = 'none'; 
            if (addEmployeeForm) addEmployeeForm.reset();
        });
    }

    if (addEmployeeForm) {
        addEmployeeForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const submitBtn = document.getElementById('submitEmployeeBtn');
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating...';
            
            const payload = {
                first_name: document.getElementById('empFirstName').value,
                last_name: document.getElementById('empLastName').value,
                email: document.getElementById('empEmail').value,
                password: document.getElementById('empPassword').value,
                department: document.getElementById('empDepartment').value,
                designation: document.getElementById('empDesignation').value,
                base_salary: parseFloat(document.getElementById('empSalary').value),
                cnic: document.getElementById('empCNIC').value,
                phone: '', 
                company_id: currentCompany
            };
            
            try {
                const response = await fetch('http://localhost:5500/api/employees', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                
                const data = await response.json();
                if (!response.ok) throw new Error(data.detail || "Failed to create employee");
                
                alert("Employee created successfully!");
                addEmployeeModal.style.display = 'none';
                addEmployeeForm.reset();
                
                await fetchEmployeesList();
                
            } catch (error) {
                console.error(error);
                alert("Error: " + error.message + "\n\nMake sure the FastAPI backend is running on port 5500.");
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });
    }

    const runPayrollBtn = document.getElementById('runPayrollBtn');
    if (runPayrollBtn) {
        runPayrollBtn.addEventListener('click', async () => {
            if (!currentCompany) return alert("Please login first.");
            
            const originalBtnText = runPayrollBtn.innerHTML;
            runPayrollBtn.disabled = true;
            runPayrollBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Running Calculations...';
            
            try {
                const response = await fetch('http://localhost:5500/api/payroll/run', {
                    method: 'POST', 
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ company_id: currentCompany, month_year: "2026-05" })
                });
                
                const data = await response.json();
                if (!response.ok) throw new Error(data.detail || "Failed to run payroll");
                
                alert(`Payroll processed for ${data.processed} employees!`);
                await fetchPayslips();
            } catch (error) {
                console.error(error);
                alert("Error: " + error.message);
            } finally {
                runPayrollBtn.disabled = false;
                runPayrollBtn.innerHTML = originalBtnText;
            }
        });
    }

    // ==========================================
    // 10. TRAINING VIDEO UPLOAD LOGIC
    // ==========================================
    const uploadVideoBtn = document.getElementById('uploadVideoBtn');
    const videoFileInput = document.getElementById('videoFileInput');

    if (uploadVideoBtn && videoFileInput) {
        uploadVideoBtn.addEventListener('click', () => {
            if (!currentUser) return alert("Please login first.");
            videoFileInput.click();
        });

        videoFileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const originalBtnText = uploadVideoBtn.innerHTML;
            uploadVideoBtn.disabled = true;
            uploadVideoBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading...';

            try {
                // Ensure unique name to avoid duplicates
                const uniqueFileName = `${Date.now()}_${file.name.replace(/\s+/g, "_")}`;

                const { data, error } = await supabase.storage
                    .from('training_videos')
                    .upload(uniqueFileName, file, {
                        cacheControl: '3600',
                        upsert: false
                    });

                if (error) throw error;

                alert("Video uploaded successfully!");
                await fetchTrainingVideos();
            } catch (err) {
                console.error("Upload error:", err);
                alert("Upload failed: " + err.message + "\n(Make sure you have HR/Admin permissions on Supabase)");
            } finally {
                uploadVideoBtn.disabled = false;
                uploadVideoBtn.innerHTML = originalBtnText;
                videoFileInput.value = ''; // Reset input
            }
        });
    }

    // ==========================================
    // 11. ADVANCED THEME AND INTERACTIVE FILTER LISTENERS
    // ==========================================
    
    // Theme Switcher Logic
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    if (themeToggleBtn) {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        themeToggleBtn.innerHTML = savedTheme === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
        
        themeToggleBtn.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            themeToggleBtn.innerHTML = newTheme === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
        });
    }

    // Dashboard Recent Checkins Filter
    const dashboardAttendanceFilter = document.getElementById('dashboardAttendanceFilter');
    if (dashboardAttendanceFilter) {
        dashboardAttendanceFilter.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            const rows = document.querySelectorAll('#attendanceTableBody tr');
            rows.forEach(row => {
                const name = row.querySelector('td')?.textContent?.toLowerCase() || '';
                row.style.display = name.includes(query) ? '' : 'none';
            });
        });
    }

    // Employee Search & Department Filters
    function filterEmployeeGrid() {
        const query = document.getElementById('employeeSearchInput')?.value.toLowerCase() || '';
        const dept = document.getElementById('employeeDeptFilter')?.value || '';
        const cards = document.querySelectorAll('#employeesGrid .employee-card');
        
        cards.forEach(card => {
            const name = card.querySelector('h3')?.textContent.toLowerCase() || '';
            const role = card.querySelector('p')?.textContent.toLowerCase() || '';
            const cardDept = card.dataset.dept || '';
            
            const matchesQuery = name.includes(query) || role.includes(query);
            const matchesDept = dept === '' || cardDept === dept;
            
            card.style.display = (matchesQuery && matchesDept) ? '' : 'none';
        });
    }
    
    document.getElementById('employeeSearchInput')?.addEventListener('input', filterEmployeeGrid);
    document.getElementById('employeeDeptFilter')?.addEventListener('change', filterEmployeeGrid);

    // Detailed Attendance Status Filters (All, Present, Late)
    const attendanceFilters = document.querySelectorAll('#attendanceFiltersContainer .filter-chip');
    attendanceFilters.forEach(chip => {
        chip.addEventListener('click', (e) => {
            attendanceFilters.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            
            const statusFilter = chip.dataset.status;
            const rows = document.querySelectorAll('#detailedAttendanceTableBody tr');
            rows.forEach(row => {
                if (!statusFilter) {
                    row.style.display = '';
                } else {
                    const badge = row.querySelector('.status-badge');
                    const statusText = badge ? badge.textContent.trim() : '';
                    row.style.display = statusText === statusFilter ? '' : 'none';
                }
            });
        });
    });

    // Payroll Table Search Filter
    const payrollSearchInput = document.getElementById('payrollSearchInput');
    if (payrollSearchInput) {
        payrollSearchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            const rows = document.querySelectorAll('#payrollTableBody tr');
            rows.forEach(row => {
                const name = row.querySelector('td')?.textContent?.toLowerCase() || '';
                row.style.display = name.includes(query) ? '' : 'none';
            });
        });
    }

    // Payroll CSV Export Logic
    const exportPayrollBtn = document.getElementById('exportPayrollBtn');
    if (exportPayrollBtn) {
        exportPayrollBtn.addEventListener('click', () => {
            const rows = document.querySelectorAll('#payrollTableBody tr');
            if (rows.length === 0) {
                alert('No payroll data available to export.');
                return;
            }
            
            let csv = 'Employee,Month/Year,Basic Salary,Tax Deduction,EOBI Deduction,Net Salary\n';
            rows.forEach(row => {
                const cols = row.querySelectorAll('td');
                if (cols.length >= 6) {
                    const name = cols[0].innerText.replace(/\s+/g, ' ').trim();
                    const month = cols[1].innerText;
                    const basic = cols[2].innerText.replace(/[^0-9.]/g, '');
                    const tax = cols[3].innerText.replace(/[^0-9.]/g, '');
                    const eobi = cols[4].innerText.replace(/[^0-9.]/g, '');
                    const net = cols[5].innerText.replace(/[^0-9.]/g, '');
                    csv += `"${name}",${month},${basic},${tax},${eobi},${net}\n`;
                }
            });
            
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.setAttribute('download', 'HRMS_Payroll_Report_May_2026.csv');
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        });
    }

    init();

} catch (err) {
    alert("CRITICAL ERROR IN APP.JS: " + err.message);
}

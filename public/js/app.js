// ===== API Helper =====
const API = {
  async fetch(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      credentials: 'include'
    });
    if (res.status === 401) {
      if (!window.location.pathname.includes('login')) {
        window.location.href = '/login.html';
      }
      throw new Error('Unauthorized');
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'เกิดข้อผิดพลาด');
    return data;
  },
  get(url) { return this.fetch(url); },
  post(url, body) { return this.fetch(url, { method: 'POST', body: JSON.stringify(body) }); },
  put(url, body) { return this.fetch(url, { method: 'PUT', body: JSON.stringify(body) }); },
  delete(url) { return this.fetch(url, { method: 'DELETE' }); }
};

// ===== Toast Notification =====
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

// ===== Check Auth =====
async function checkAuth() {
  try {
    const data = await API.get('/api/auth/me');
    return data.user;
  } catch (e) {
    if (!window.location.pathname.includes('login')) {
      window.location.href = '/login.html';
    }
    return null;
  }
}

// ===== Init Sidebar =====
function initSidebar(activePage) {
  const user = JSON.parse(sessionStorage.getItem('user') || '{}');
  const sidebarHTML = `
    <div class="sidebar-header">
      <img src="/img/logo.png" alt="Logo" onerror="this.style.display='none'">
      <div>
        <div class="hospital-name">รพ.โคกศรีสุพรรณ</div>
        <div class="system-name">ระบบจัดการครุภัณฑ์</div>
      </div>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-section-title">เมนูหลัก</div>
      <a class="nav-item ${activePage === 'dashboard' ? 'active' : ''}" href="/dashboard.html">
        <span class="icon">📊</span> แดชบอร์ด
      </a>
      <a class="nav-item ${activePage === 'equipment' ? 'active' : ''}" href="/equipment-list.html">
        <span class="icon">🖥️</span> ครุภัณฑ์ทั้งหมด
      </a>
      ${user.role === 'admin' ? `
      <a class="nav-item ${activePage === 'add' ? 'active' : ''}" href="/equipment-form.html">
        <span class="icon">➕</span> เพิ่มครุภัณฑ์
      </a>
      ` : ''}

      <div class="nav-section-title">การจัดการ</div>
      <a class="nav-item ${activePage === 'loan' ? 'active' : ''}" href="/loan-management.html">
        <span class="icon">🔄</span> ยืม-คืนอุปกรณ์
      </a>
      <a class="nav-item ${activePage === 'scan' ? 'active' : ''}" href="/scan.html">
        <span class="icon">📷</span> สแกน QR Code
      </a>

      <div class="nav-section-title">รายงาน</div>
      <a class="nav-item ${activePage === 'reports' ? 'active' : ''}" href="/reports.html">
        <span class="icon">📈</span> รายงานผู้บริหาร
      </a>

      <div class="nav-section-title">ตั้งค่า</div>
      ${user.role === 'admin' ? `
      <a class="nav-item ${activePage === 'departments' ? 'active' : ''}" href="/departments.html">
        <span class="icon">🏢</span> จัดการแผนก
      </a>
      <a class="nav-item ${activePage === 'users' ? 'active' : ''}" href="/users.html">
        <span class="icon">👥</span> จัดการผู้ใช้งาน
      </a>
      <a class="nav-item ${activePage === 'settings' ? 'active' : ''}" href="/settings.html">
        <span class="icon">⚙️</span> ตั้งค่าระบบ
      </a>
      ` : ''}
      <a class="nav-item ${activePage === 'profile' ? 'active' : ''}" href="/change-password.html">
        <span class="icon">🔑</span> เปลี่ยนรหัสผ่าน
      </a>
    </nav>
    <div class="sidebar-footer">
      <div class="user-info">
        <div class="user-avatar">${(user.fullname || 'U')[0]}</div>
        <div class="user-details">
          <div class="name">${user.fullname || 'User'}</div>
          <div class="role">${user.department || ''}</div>
        </div>
        <button onclick="logout()" class="btn btn-ghost btn-sm" title="ออกจากระบบ">🚪</button>
      </div>
    </div>
  `;
  document.getElementById('sidebar').innerHTML = sidebarHTML;
  loadSystemSettings();
}

async function loadSystemSettings() {
  try {
    const data = await API.get('/api/setup/config');
    if (data.success && data.config.LOGO_WIDTH) {
      document.documentElement.style.setProperty('--logo-width', data.config.LOGO_WIDTH + 'px');
      const logoImg = document.querySelector('.sidebar-header img');
      if (logoImg) {
        logoImg.style.width = data.config.LOGO_WIDTH + 'px';
      }
    }
  } catch (e) {
    console.error('Failed to load system settings', e);
  }
}

async function logout() {
  await API.post('/api/auth/logout');
  sessionStorage.removeItem('user');
  window.location.href = '/login.html';
}

// ===== Dropdown loaders =====
async function loadDepartments(selectId, selected) {
  const depts = await API.get('/api/departments');
  const sel = document.getElementById(selectId);
  if (!sel) return depts;
  sel.innerHTML = '<option value="">-- เลือกแผนก --</option>';
  depts.forEach(d => {
    sel.innerHTML += `<option value="${d.id}" ${d.id == selected ? 'selected' : ''}>${d.dept_name}</option>`;
  });
  return depts;
}

async function loadCategories(selectId, selected) {
  const cats = await API.get('/api/categories');
  const sel = document.getElementById(selectId);
  if (!sel) return cats;
  sel.innerHTML = '<option value="">-- เลือกประเภท --</option>';
  cats.forEach(c => {
    sel.innerHTML += `<option value="${c.id}" ${c.id == selected ? 'selected' : ''}>${c.name}</option>`;
  });
  return cats;
}

// ===== Status badge helper =====
function statusBadge(status) {
  const map = {
    'active': ['ใช้งาน', 'badge-active'],
    'broken': ['ชำรุด', 'badge-broken'],
    'retired': ['ปลดระวาง', 'badge-retired'],
    'available': ['ว่าง', 'badge-available']
  };
  const [label, cls] = map[status] || [status, ''];
  return `<span class="badge ${cls}">${label}</span>`;
}

function loanStatusBadge(status) {
  return status === 'active'
    ? '<span class="badge badge-on-loan">กำลังยืม</span>'
    : '<span class="badge badge-active">คืนแล้ว</span>';
}

// ===== Date formatter =====
function formatDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ===== Number formatter =====
function formatNumber(n) {
  return (n || 0).toLocaleString('th-TH');
}

function formatCurrency(n) {
  return (n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2 });
}

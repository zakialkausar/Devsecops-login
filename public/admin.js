const pageMessage = document.getElementById('page-message');
const refreshButton = document.getElementById('refresh-button');

function showMessage(message, type = 'info') {
    pageMessage.textContent = message;
    pageMessage.className = `message ${type}`;
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? '-';
    }
}

async function fetchJson(url) {
    const response = await fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
            'Accept': 'application/json'
        }
    });

    if (response.status === 401) {
        window.location.replace('/login.html');
        throw new Error('Sesi berakhir. Silakan login kembali.');
    }

    if (response.status === 403) {
        throw new Error('Akses ditolak. Khusus administrator.');
    }

    if (!response.ok) {
        throw new Error(`Permintaan gagal: HTTP ${response.status}`);
    }

    return response.json();
}


function createCell(value, column) {
    const cell = document.createElement('td');

    const displayValue = column === 'created_at'
        ? formatWIB(value)
        : value;

    cell.textContent = displayValue === null || displayValue === undefined
        ? '-'
        : String(displayValue);

    return cell;
}

function renderTable(tableId, rows, columns, emptyMessage) {
    const table = document.getElementById(tableId);
    const fragment = document.createDocumentFragment();

    if (!rows || rows.length === 0) {
        const row = document.createElement('tr');
        const cell = createCell(emptyMessage);

        cell.colSpan = columns.length;
        row.appendChild(cell);
        fragment.appendChild(row);
    } else {
        rows.forEach(item => {
            const row = document.createElement('tr');

            columns.forEach(column => {
                row.appendChild(createCell(item[column], column));
            });

            fragment.appendChild(row);
        });
    }

    table.replaceChildren(fragment);
}

function renderStats(stats) {
    setText('total-users', stats.total_users);
    setText('total-admins', stats.total_admins);
    setText('total-activities', stats.total_activities);
    setText('total-requests', stats.total_requests);
    setText('successful-logins', stats.successful_logins);
    setText('failed-logins', stats.failed_logins);
    setText('csrf-failures', stats.csrf_failures);

    const responseTime = Number(stats.avg_response_time);

    setText(
        'avg-response-time',
        Number.isFinite(responseTime)
            ? `${responseTime.toFixed(2)} ms`
            : '-'
    );
}

function formatWIB(value) {
    if (!value) return '-';

    // Timestamp SQLite: YYYY-MM-DD HH:mm:ss (UTC)
    const normalized = String(value).replace(' ', 'T') + 'Z';
    const date = new Date(normalized);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
    }).format(date).replace(/\./g, ':');
}


async function loadDashboard() {
    refreshButton.disabled = true;
    refreshButton.textContent = 'Memuat...';

    try {
        showMessage('Memuat data monitoring administrator...');

        const [
            stats,
            activity,
            securityEvents,
            httpLogs
        ] = await Promise.all([
            fetchJson('/api/admin/stats'),
            fetchJson('/api/admin/activity?limit=10'),
            fetchJson('/api/admin/security-events?limit=10'),
            fetchJson('/api/admin/http-logs?limit=10')
        ]);

        renderStats(stats);

        renderTable(
            'activity-table',
            activity.data,
            ['created_at', 'username', 'activity', 'ip_address'],
            'Belum ada aktivitas.'
        );

        renderTable(
            'security-table',
            securityEvents.data,
            [
                'created_at',
                'username',
                'event_type',
                'description',
                'ip_address'
            ],
            'Belum ada security events.'
        );

        renderTable(
            'http-table',
            httpLogs.data,
            [
                'created_at',
                'method',
                'endpoint',
                'status_code',
                'response_time_ms',
                'ip_address'
            ],
            'Belum ada HTTP logs.'
        );

        showMessage(
            `Data berhasil diperbarui. Terakhir diperbarui: ${new Date().toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hourCycle: 'h23'
})}`,            
'success'
        );
    } catch (error) {
        console.error('[ADMIN DASHBOARD]', error);
        showMessage(error.message || 'Gagal memuat data dashboard.', 'error');
    } finally {
        refreshButton.disabled = false;
        refreshButton.textContent = 'Refresh Data';
    }
}

async function initializeDashboard() {
    try {
        const session = await fetchJson('/api/session');

        if (session.role !== 'admin') {
            showMessage('Akses ditolak. Halaman ini khusus administrator.', 'error');
            window.location.replace('/dashboard.html');
            return;
        }

        setText('admin-username', session.username);

        await loadDashboard();
    } catch (error) {
        console.error('[ADMIN AUTH]', error);
        showMessage(error.message || 'Gagal memeriksa sesi administrator.', 'error');
    }
}

refreshButton.addEventListener('click', loadDashboard);

initializeDashboard();

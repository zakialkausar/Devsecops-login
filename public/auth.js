const form = document.querySelector('form');

async function getCsrfToken() {
    const response = await fetch('/api/csrf', {
        credentials: 'same-origin'
    });

    if (!response.ok) {
        throw new Error('Gagal mendapatkan CSRF token');
    }

    const data = await response.json();

    return data.csrfToken;
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    try {
        const csrfToken = await getCsrfToken();

        const csrfInput = form.querySelector('#csrfToken');

        if (csrfInput) {
        csrfInput.value = csrfToken;
}

        const formData = new FormData(form);
        const endpoint = form.getAttribute('action');

        const response = await fetch(endpoint, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: formData.get('username'),
                password: formData.get('password'),
                csrfToken
            })
        });

        const data = await response.json();

        if (response.ok) {
            if (endpoint === '/register') {
                alert('Registrasi berhasil. Silakan login.');
                window.location.href = '/login.html';
            } else {
                const sessionResponse = await fetch('/api/session', {
                    method: 'GET',
                    credentials: 'same-origin'
                });

                if (!sessionResponse.ok) {
                    throw new Error('Gagal memverifikasi sesi login');
                }

                const sessionData = await sessionResponse.json();

                if (sessionData.role === 'admin') {
                    window.location.href = '/admin.html';
                } else {
                    window.location.href = '/dashboard.html';
                }
            }
        } else {
            alert(data.message || 'Permintaan gagal');
        }
    } catch {
        alert('Terjadi kesalahan saat menghubungi server');
    }
});
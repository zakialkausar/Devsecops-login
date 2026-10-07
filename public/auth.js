const form = document.querySelector('form');

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(form);
    const endpoint = form.getAttribute('action');

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            username: formData.get('username'),
            password: formData.get('password')
        })
    });

    const data = await response.json();

    if (response.ok) {
        if (endpoint === '/register') {
            alert('Registrasi berhasil. Silakan login.');
            window.location.href = '/login.html';
        } else {
            window.location.href = '/dashboard.html';
        }
    } else {
        alert(data.message || 'Permintaan gagal');
    }
});
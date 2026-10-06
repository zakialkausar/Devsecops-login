const form = document.querySelector('form');

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(form);

    const response = await fetch('/register', {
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
        alert('Registrasi berhasil. Silakan login.');
        window.location.href = '/login.html';
    } else {
        alert(data.message || 'Registrasi gagal');
    }
});

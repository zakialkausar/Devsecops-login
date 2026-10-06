const form = document.querySelector('form');

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(form);

    const response = await fetch('/login', {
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
        window.location.href = '/dashboard.html';
    } else {
        alert(data.message || 'Login gagal');
    }
});
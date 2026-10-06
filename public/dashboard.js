fetch("/api/session")
    .then(response => {
        if (!response.ok) {
            window.location.href = "/login.html";
            return;
        }

        return response.json();
    })
    .then(data => {
        if (data) {
            document.getElementById("welcome").textContent =
                "Selamat datang, " + data.username + "!";
        }
    })
    .catch(() => {
        window.location.href = "/login.html";
    });

const API = "https://rdlotto.com/api/v1";

let allResults = [];
let activeFilter = "todas";

const resultsEl = document.getElementById("results");
const messageEl = document.getElementById("message");

function getList(payload) {
    if (Array.isArray(payload)) return payload;

    for (const key of [
        "results", "data", "draws", "latest", "items"
    ]) {
        if (Array.isArray(payload?.[key])) {
            return payload[key];
        }
    }

    return [];
}

function isAmerican(item) {
    const text = (
        (item.operator || "") + " " +
        (item.game || "") + " " +
        (item.name || "")
    ).toLowerCase();

    return /powerball|mega millions|new york|florida|nueva york/.test(text);
}

function formatDate(date) {
    if (!date) return "Fecha no disponible";

    const parts = String(date).split("-");

    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    return date;
}

function createBall(number, bonus = false) {
    const ball = document.createElement("span");

    ball.className = bonus ? "ball bonus" : "ball";
    ball.textContent = String(number);

    return ball;
}

function render() {
    const search = document
        .getElementById("searchInput")
        .value.toLowerCase();

    const filtered = allResults.filter(item => {
        const american = isAmerican(item);

        const categoryOK =
            activeFilter === "todas" ||
            (activeFilter === "americanas" && american) ||
            (activeFilter === "dominicanas" && !american);

        const text = [
            item.operator,
            item.name,
            item.game
        ].join(" ").toLowerCase();

        return categoryOK && text.includes(search);
    });

    resultsEl.replaceChildren();

    document.getElementById("totalCount").textContent =
        allResults.length;

    document.getElementById("verifiedCount").textContent =
        allResults.filter(item =>
            String(item.status).toLowerCase() === "verified"
        ).length;

    if (!filtered.length) {
        const empty = document.createElement("div");
        empty.className = "empty";
        empty.textContent = "No hay resultados disponibles.";
        resultsEl.append(empty);
        return;
    }

    filtered.forEach(item => {
        const card = document.createElement("article");
        card.className = "result-card";

        const top = document.createElement("div");
        top.className = "card-top";

        const titleBox = document.createElement("div");

        const title = document.createElement("div");
        title.className = "operator";
        title.textContent = item.operator || "Lotería";

        const game = document.createElement("div");
        game.className = "game-name";
        game.textContent = item.name || item.game || "Sorteo";

        titleBox.append(title, game);

        const status = document.createElement("span");
        status.className = "status";

        const state = String(item.status || "").toLowerCase();

        if (state === "verified") {
            status.textContent = "VERIFICADO";
        } else if (state.includes("live")) {
            status.textContent = "EN VIVO · PROVISIONAL";
            status.classList.add("live");
        } else {
            status.textContent = "PUBLICADO";
            status.classList.add("other");
        }

        top.append(titleBox, status);

        const balls = document.createElement("div");
        balls.className = "balls";

        if (Array.isArray(item.numbers)) {
            item.numbers.forEach(number => {
                balls.append(createBall(number));
            });
        }

        if (Array.isArray(item.bonus)) {
            item.bonus.forEach(number => {
                balls.append(createBall(number, true));
            });
        }

        if (!balls.children.length) {
            const pending = document.createElement("span");
            pending.className = "game-name";
            pending.textContent = "Números no disponibles";
            balls.append(pending);
        }

        const foot = document.createElement("div");
        foot.className = "card-foot";

        const date = document.createElement("span");
        date.textContent =
            formatDate(item.date) + " · " + (item.session || "");

        const time = document.createElement("span");
        time.textContent = item.time || "";

        foot.append(date, time);
        card.append(top, balls, foot);

        if (item.url) {
            const link = document.createElement("a");
            link.href = item.url;
            link.target = "_blank";
            link.rel = "noopener";
            link.textContent = "Ver fuente ↗";
            card.append(link);
        }

        resultsEl.append(card);
    });
}

async function loadLatest() {
    const button = document.getElementById("refreshBtn");

    button.disabled = true;
    button.textContent = "Actualizando...";

    messageEl.textContent =
        "Consultando los resultados más recientes...";

    try {
        const response = await fetch(
            `${API}/latest`,
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error("Error HTTP " + response.status);
        }

        const payload = await response.json();

        allResults = getList(payload);

        allResults.sort((a, b) =>
            `${b.date || ""}${b.time || ""}`.localeCompare(
                `${a.date || ""}${a.time || ""}`
            )
        );

        render();

        messageEl.textContent = allResults.length
            ? "Resultados recibidos correctamente."
            : "Todavía no hay sorteos publicados.";

        document.getElementById("updatedAt").textContent =
            "Actualizado: " +
            new Date().toLocaleTimeString("es-DO");

    } catch (error) {
        messageEl.textContent =
            "No pudimos conectar. Comprueba tu internet e inténtalo de nuevo.";

        console.error(error);

    } finally {
        button.disabled = false;
        button.textContent = "↻ Actualizar resultados";
    }
}

async function loadDate(date) {
    if (!date) return;

    messageEl.textContent = "Buscando resultados...";

    try {
        const response = await fetch(
            `${API}/results?date=${encodeURIComponent(date)}`,
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error("Error HTTP " + response.status);
        }

        const payload = await response.json();

        allResults = getList(payload);

        render();

        messageEl.textContent = allResults.length
            ? "Resultados encontrados para " + formatDate(date)
            : "No hay resultados publicados para esa fecha.";

    } catch (error) {
        messageEl.textContent =
            "No fue posible consultar esa fecha.";

        console.error(error);
    }
}

document.getElementById("refreshBtn")
    .addEventListener("click", loadLatest);

document.getElementById("searchInput")
    .addEventListener("input", render);

document.querySelectorAll(".filter").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".filter")
            .forEach(b => b.classList.remove("active"));

        button.classList.add("active");

        activeFilter = button.dataset.filter;

        render();
    });
});

document.getElementById("dateBtn")
    .addEventListener("click", () => {
        const date = document.getElementById("dateInput").value;
        loadDate(date);
    });

document.getElementById("dateInput").value =
    new Date().toLocaleDateString("en-CA");

loadLatest();

// Actualización automática cada 20 segundos.
setInterval(loadLatest, 20000);

const canvas = document.getElementById("gameCanvas");
canvas.width = 800;
canvas.height = 500;
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const timerElement = document.getElementById("timer");
const messageElement = document.getElementById("message");
const startBtn = document.getElementById("startBtn");

const coinAudioEl = document.getElementById("coinSound");
const hitAudioEl = document.getElementById("hitSound");
const winAudioEl = document.getElementById("winSound");

function playSound(audioEl) {
    if (!audioEl) return;
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {
        // Mengabaikan error jika browser memblokir autoplay sebelum interaksi user
    });
}

let score = 0;
let timeLeft = 60;
let gameState = "START"; // "START" | "PLAYING" | "GAME_OVER"
let isWin = false;
let timerInterval = null;
let hitCooldown = 0;

const WIN_SCORE = 100;
const COIN_POINTS = 10;

const BASE_PLAYER_COLOR = "#38bdf8";
const player = {
    x: 180,
    y: 180,
    width: 70,
    height: 36,
    speed: 5,
    color: BASE_PLAYER_COLOR
};

const hazard = {
    x: 620,
    y: 140,
    width: 40,
    height: 40,
    color: "#dc2626"
};

const coins = [];
const COIN_COUNT = 3;
const COIN_RADIUS = 15;

// Efek visual floating text (+10)
const floatingTexts = [];

function spawnFloatingText(x, y, text, color = "#facc15") {
    floatingTexts.push({
        x,
        y,
        text,
        color,
        alpha: 1,
        vy: -1.2
    });
}

function updateFloatingTexts() {
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy;
        ft.alpha -= 0.025;
        if (ft.alpha <= 0) {
            floatingTexts.splice(i, 1);
        }
    }
}

function drawFloatingTexts() {
    for (const ft of floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.fillStyle = ft.color;
        ctx.font = "bold 18px Arial";
        ctx.textAlign = "center";
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    }
    ctx.textAlign = "left";
}

// Audio helper: pakai <audio> jika tersedia, fallback ke Web Audio API
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, duration, type = "sine", volume = 0.12) {
    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

function playCoinSound() {
    if (coinAudioEl && coinAudioEl.getAttribute("src")) {
        coinAudioEl.currentTime = 0;
        coinAudioEl.play().catch(() => {
            playTone(784, 0.12, "triangle", 0.14);
            setTimeout(() => playTone(1046.5, 0.16, "triangle", 0.14), 70);
        });
    } else {
        playTone(784, 0.12, "triangle", 0.14);
        setTimeout(() => playTone(1046.5, 0.16, "triangle", 0.14), 70);
    }
}

function playHitSound() {
    if (hitAudioEl && hitAudioEl.getAttribute("src")) {
        hitAudioEl.currentTime = 0;
        hitAudioEl.play().catch(() => playTone(160, 0.22, "sawtooth", 0.14));
    } else {
        playTone(160, 0.22, "sawtooth", 0.14);
    }
}

function playWinSound() {
    if (winAudioEl && winAudioEl.getAttribute("src")) {
        winAudioEl.currentTime = 0;
        winAudioEl.play().catch(() => {
            playTone(523.25, 0.12, "triangle", 0.14);
            setTimeout(() => playTone(659.25, 0.12, "triangle", 0.14), 100);
            setTimeout(() => playTone(783.99, 0.25, "triangle", 0.16), 200);
        });
    } else {
        playTone(523.25, 0.12, "triangle", 0.14);
        setTimeout(() => playTone(659.25, 0.12, "triangle", 0.14), 100);
        setTimeout(() => playTone(783.99, 0.25, "triangle", 0.16), 200);
    }
}

function randomCoinPosition(radius, max) {
    return Math.floor(Math.random() * (max - radius * 2)) + radius;
}

for (let i = 0; i < COIN_COUNT; i++) {
    coins.push({
        x: randomCoinPosition(COIN_RADIUS, canvas.width),
        y: randomCoinPosition(COIN_RADIUS, canvas.height),
        radius: COIN_RADIUS,
        color: "#facc15"
    });
}

const keys = {};

document.addEventListener("keydown", function (event) {
    keys[event.key.toLowerCase()] = true;
});

document.addEventListener("keyup", function (event) {
    keys[event.key.toLowerCase()] = false;
});

function isRectColliding(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

function isCircleRectColliding(rect, circle) {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    return (dx * dx + dy * dy) <= (circle.radius * circle.radius);
}

function movePlayer() {
    if (keys["w"] || keys["arrowup"]) player.y -= player.speed;
    if (keys["s"] || keys["arrowdown"]) player.y += player.speed;
    if (keys["a"] || keys["arrowleft"]) player.x -= player.speed;
    if (keys["d"] || keys["arrowright"]) player.x += player.speed;

    player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
    player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));
}

function moveCoin(coin) {
    coin.x = randomCoinPosition(coin.radius, canvas.width);
    coin.y = randomCoinPosition(coin.radius, canvas.height);
}

function resetObjects() {
    player.x = 180;
    player.y = 180;
    player.color = BASE_PLAYER_COLOR;

    hazard.x = 620;
    hazard.y = 140;

    floatingTexts.length = 0;

    for (const coin of coins) {
        moveCoin(coin);
    }
}

function finishGame(won, reasonText) {
    gameState = "GAME_OVER";
    isWin = won;
    clearInterval(timerInterval);

    if (won) {
        playWinSound();
    } else {
        playHitSound();
    }

    if (messageElement) {
        messageElement.innerText = reasonText;
        messageElement.style.color = won ? "#4ade80" : "#f87171";
    }
    if (startBtn) {
        startBtn.textContent = "Restart";
    }
}

function startGame() {
    score = 0;
    timeLeft = 60;
    isWin = false;
    hitCooldown = 0;
    gameState = "PLAYING";

    resetObjects();

    if (startBtn) startBtn.textContent = "Restart";
    if (scoreElement) scoreElement.innerText = score;
    if (timerElement) timerElement.innerText = timeLeft;
    if (messageElement) {
        messageElement.innerText = "Kumpulkan koin hingga " + WIN_SCORE + " poin! Hindari kotak merah.";
        messageElement.style.color = "#e5e7eb";
    }

    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (gameState !== "PLAYING") return;

        timeLeft--;
        if (timerElement) timerElement.innerText = timeLeft;

        if (timeLeft <= 0) {
            timeLeft = 0;
            if (timerElement) timerElement.innerText = timeLeft;
            if (score >= WIN_SCORE) {
                finishGame(true, "YOU WIN! Target skor tercapai.");
            } else {
                finishGame(false, "GAME OVER! Waktu habis.");
            }
        }
    }, 1000);
}

function update() {
    if (gameState !== "PLAYING") return;

    if (hitCooldown > 0) hitCooldown--;
    updateFloatingTexts();
    movePlayer();

    for (const coin of coins) {
        if (isCircleRectColliding(player, coin)) {
            score += COIN_POINTS;
            playCoinSound();
            spawnFloatingText(coin.x, coin.y - 10, "+" + COIN_POINTS, "#fde047");

            // Visual polish: flash kuning saat ambil coin
            player.color = "#facc15";
            setTimeout(() => {
                if (gameState === "PLAYING") player.color = BASE_PLAYER_COLOR;
            }, 150);

            if (scoreElement) scoreElement.innerText = score;
            if (messageElement) {
                messageElement.innerText = "Coin didapatkan! Skor: " + score;
                messageElement.style.color = "#facc15";
            }

            moveCoin(coin);

            if (score >= WIN_SCORE) {
                finishGame(true, "YOU WIN! Kamu mencapai " + WIN_SCORE + " poin!");
                return;
            }
        }
    }

    if (isRectColliding(player, hazard) && hitCooldown === 0) {
        hitCooldown = 35;
        playHitSound();
        spawnFloatingText(player.x + player.width / 2, player.y - 8, "AWAS!", "#f87171");
        if (messageElement) {
            messageElement.innerText = "Bahaya! Kamu menyentuh objek merah!";
            messageElement.style.color = "#f87171";
        }
    }
}

function drawHUD() {
    ctx.fillStyle = "rgba(17, 19, 23, 0.75)";
    ctx.fillRect(10, 8, canvas.width - 20, 38);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px Arial";
    ctx.textAlign = "left";
    ctx.fillText("SCORE: " + score + " / " + WIN_SCORE, 22, 34);

    ctx.textAlign = "right";
    ctx.fillStyle = timeLeft <= 10 ? "#f87171" : "#ffffff";
    ctx.fillText("TIME: " + timeLeft + "s", canvas.width - 22, 34);
    ctx.textAlign = "left";
}

function drawGame() {
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, player.width, player.height);

    ctx.fillStyle = hazard.color;
    ctx.fillRect(hazard.x, hazard.y, hazard.width, hazard.height);

    for (const coin of coins) {
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, coin.radius, 0, Math.PI * 2);
        ctx.fillStyle = coin.color;
        ctx.fill();
        ctx.strokeStyle = "#a16207";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
    }

    drawFloatingTexts();
    drawHUD();
}

function drawStartScreen() {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 36px Arial";
    ctx.textAlign = "center";
    ctx.fillText("CATCH THE COIN", canvas.width / 2, 155);

    ctx.font = "18px Arial";
    ctx.fillStyle = "#fdfbfb";
    ctx.fillText("Gerakkan player dengan WASD atau Arrow Keys", canvas.width / 2, 210);
    ctx.fillText("Ambil koin kuning (+10 poin) sebelum waktu habis", canvas.width / 2, 242);
    ctx.fillText("Target menang: " + WIN_SCORE + " poin • Hindari kotak merah", canvas.width / 2, 274);

    ctx.font = "bold 18px Arial";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("Klik tombol Start di bawah untuk memulai", canvas.width / 2, 330);
    ctx.textAlign = "left";
}

function drawGameOver() {
    drawGame();

    ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.fillStyle = isWin ? "#4ade80" : "#f87171";
    ctx.font = "bold 40px Arial";
    ctx.fillText(isWin ? "YOU WIN!" : "GAME OVER", canvas.width / 2, 185);

    ctx.fillStyle = "#efecec";
    ctx.font = "22px Arial";
    ctx.fillText("Final Score: " + score, canvas.width / 2, 235);

    ctx.font = "17px Arial";
    ctx.fillStyle = "#f0eded";
    ctx.fillText("Klik tombol Restart untuk bermain lagi", canvas.width / 2, 280);
    ctx.textAlign = "left";
}

function drawScreen() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (gameState === "START") {
        drawStartScreen();
    } else if (gameState === "PLAYING") {
        drawGame();
    } else if (gameState === "GAME_OVER") {
        drawGameOver();
    }
}

function gameLoop() {
    update();
    drawScreen();
    requestAnimationFrame(gameLoop);
}

if (startBtn) {
    startBtn.addEventListener("click", startGame);
}
gameLoop();
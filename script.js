
/* =====================================================
   ROLLING BALL 2D - FULL SCREEN BLUE THEME
   Controls movement, obstacles, stars, scoring,
   difficulty, and game screens.
   ===================================================== */

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;
const horizon = 65;
const ballY = 510;
const ballRadius = 28;
const roadCenter = W / 2;
const roadTopWidth = 190;
const roadBottomWidth = 730;
const BOX_SIZE = 76;
const STAR_SIZE = 34;

let ballX = W / 2;
let targetX = W / 2;
let running = false;
let paused = false;
let animationId = null;

let obstacles = [];
let collectibles = [];

let score = 0;
let stars = 0;
let speedLevel = 1;
let lastTime = 0;
let obstacleTimer = 0;
let starTimer = 0;
let roadOffset = 0;

const keys = {};

function getBestTime() {
    try {
        return Number(localStorage.getItem("rollingBallBest")) || 0;
    } catch (error) {
        return 0;
    }
}

function updateBestTime() {
    const best = Math.floor(getBestTime()) + "s";

    document.getElementById("besttime").textContent = best;
    document.getElementById("menuBest").textContent = best;
}

updateBestTime();

function project(depth) {
    const d = Math.max(0, Math.min(1, depth));

    return {
        y: horizon + d * (H - horizon),
        width: roadTopWidth + (roadBottomWidth - roadTopWidth) * d
    };
}

function laneX(lane, depth) {
    const road = project(depth);
    const laneWidth = road.width / 3;

    return roadCenter + (lane - 1) * laneWidth;
}

function startGame() {
    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    animationId = null;
    running = true;
    paused = false;

    ballX = W / 2;
    targetX = W / 2;

    score = 0;
    stars = 0;
    speedLevel = 1;

    obstacles = [];
    collectibles = [];

    obstacleTimer = 0;
    starTimer = 0;
    roadOffset = 0;
    lastTime = 0;

    keys.ArrowLeft = false;
    keys.ArrowRight = false;
    keys.a = false;
    keys.d = false;

    document.getElementById("menu").classList.add("hidden");
    document.getElementById("gamescene").classList.remove("hidden");
    document.getElementById("gameover").classList.add("hidden");
    document.getElementById("pauseoverlay").classList.add("hidden");
    document.getElementById("pausebutton").textContent = "Ⅱ PAUSE";

    updateStats();

    animationId = requestAnimationFrame(gameLoop);
}

function updateStats() {
    document.getElementById("score").textContent =
        Math.floor(score) + "s";

    document.getElementById("stars").textContent = stars;
    document.getElementById("speed").textContent = speedLevel;
}

function drawRoad(deltaTime) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);

    sky.addColorStop(0, "#0b1b35");
    sky.addColorStop(0.45, "#142b4a");
    sky.addColorStop(1, "#070d18");

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const topLeft = roadCenter - roadTopWidth / 2;
    const topRight = roadCenter + roadTopWidth / 2;
    const bottomLeft = roadCenter - roadBottomWidth / 2;
    const bottomRight = roadCenter + roadBottomWidth / 2;

    // Draw the road.
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(topLeft, horizon);
    ctx.lineTo(topRight, horizon);
    ctx.lineTo(bottomRight, H);
    ctx.lineTo(bottomLeft, H);
    ctx.closePath();
    ctx.fill();

    // Draw the road edges.
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(topLeft, horizon);
    ctx.lineTo(bottomLeft, H);
    ctx.moveTo(topRight, horizon);
    ctx.lineTo(bottomRight, H);
    ctx.stroke();

    // Animate the lane markings.
    roadOffset = (roadOffset + deltaTime * getRoadSpeed()) % 1;

    for (let i = 0; i < 13; i++) {
        const depth = (i / 13 + roadOffset) % 1;
        const road = project(depth);
        const laneWidth = road.width / 3;
        const dashHeight = 8 + depth * 15;

        for (let divider = 1; divider <= 2; divider++) {
            const x = roadCenter + (divider - 1.5) * laneWidth;

            ctx.fillStyle = "#93c5fd";
            ctx.fillRect(x - 1.5, road.y, 3, dashHeight);
        }
    }

    // Draw the far end of the road.
    ctx.strokeStyle = "#60a5fa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(topLeft, horizon);
    ctx.lineTo(topRight, horizon);
    ctx.stroke();
}

function getRoadSpeed() {
    if (score < 5) return 0.45;
    if (score < 10) return 0.8;

    return 1.2 + Math.min((score - 10) * 0.015, 0.5);
}

function drawBall() {
    // Ball shadow.
    ctx.fillStyle = "#00000088";
    ctx.beginPath();
    ctx.ellipse(
        ballX,
        ballY + 17,
        ballRadius * 1.2,
        11,
        0,
        0,
        Math.PI * 2
    );
    ctx.fill();

    // Ball color gradient.
    const gradient = ctx.createRadialGradient(
        ballX - 10,
        ballY - 12,
        3,
        ballX,
        ballY,
        ballRadius
    );

    gradient.addColorStop(0, "#bfdbfe");
    gradient.addColorStop(0.35, "#3b82f6");
    gradient.addColorStop(1, "#1e3a8a");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(ballX, ballY, ballRadius, 0, Math.PI * 2);
    ctx.fill();

    // Ball highlight.
    ctx.fillStyle = "#ffffffcc";
    ctx.beginPath();
    ctx.arc(ballX - 9, ballY - 10, 6, 0, Math.PI * 2);
    ctx.fill();

    // Ball outline.
    ctx.strokeStyle = "#60a5fa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ballX, ballY, ballRadius, 0, Math.PI * 2);
    ctx.stroke();
}

function obstacleBlocksStar(lane, depth) {
    return collectibles.some(function(item) {
        return item.lane === lane &&
            Math.abs(item.depth - depth) < 0.38;
    });
}

function createObstacle() {
    const availableLanes = [0, 1, 2].filter(function(lane) {
        const blockedByObstacle = obstacles.some(function(obstacle) {
            return obstacle.lane === lane && obstacle.depth < 0.3;
        });

        return !blockedByObstacle && !obstacleBlocksStar(lane, 0);
    });

    if (availableLanes.length === 0) return;

    const lane = availableLanes[
        Math.floor(Math.random() * availableLanes.length)
    ];

    obstacles.push({
        lane: lane,
        depth: 0,
        size: BOX_SIZE
    });
}

function drawObstacle(obstacle) {
    const road = project(obstacle.depth);
    const laneWidth = road.width / 3;
    const x = laneX(obstacle.lane, obstacle.depth);

    const fixedHeight = BOX_SIZE;

    const left = x - laneWidth / 2;
    const top = road.y - fixedHeight / 2;

    // Shadow
    ctx.fillStyle = "#00000099";
    ctx.fillRect(left + 4, top + 5, laneWidth, fixedHeight);

    // Main obstacle
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(left, top, laneWidth, fixedHeight);

    // Highlight
    ctx.fillStyle = "#60a5fa";
    ctx.fillRect(
        left + 4,
        top + 4,
        laneWidth - 8,
        fixedHeight - 8
    );

    // Top edge
    ctx.fillStyle = "#bfdbfe";
    ctx.fillRect(left, top, laneWidth, 4);
}

function getObstacleSpeed() {
    if (score < 5) return 0.36;
    if (score < 10) return 0.55;

    return 0.78 + Math.min((score - 10) * 0.012, 0.3);
}

function updateObstacles(deltaTime) {
    obstacleTimer += deltaTime;

    let spawnDelay = 1.35;

    if (score >= 10) {
        spawnDelay = 0.85;
    } else if (score >= 5) {
        spawnDelay = 1.05;
    }

    if (obstacleTimer >= spawnDelay) {
        createObstacle();
        obstacleTimer = 0;
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];

        obstacle.depth += deltaTime * getObstacleSpeed();

        drawObstacle(obstacle);

        const road = project(obstacle.depth);
        const laneWidth = road.width / 3;
        const obstacleX = laneX(obstacle.lane, obstacle.depth);

        // Calculate the obstacle's actual rectangle.
        const left = obstacleX - laneWidth / 2;
        const right = obstacleX + laneWidth / 2;
        const top = road.y - BOX_SIZE / 2;
        const bottom = road.y + BOX_SIZE / 2;

        // Find the closest point between the ball and obstacle.
        const closestX = Math.max(left, Math.min(ballX, right));
        const closestY = Math.max(top, Math.min(ballY, bottom));

        const dx = ballX - closestX;
        const dy = ballY - closestY;

        // Game over only when the ball physically touches the obstacle.
        if (dx * dx + dy * dy <= ballRadius * ballRadius) {
            endGame();
            return;
        }

        if (obstacle.depth > 1.12) {
            obstacles.splice(i, 1);
        }
    }
}

function createCollectible() {
    const safeLanes = [0, 1, 2].filter(function(lane) {
        const obstacleNearby = obstacles.some(function(obstacle) {
            return obstacle.lane === lane && obstacle.depth < 0.6;
        });

        const starNearby = collectibles.some(function(item) {
            return item.lane === lane && item.depth < 0.35;
        });

        return !obstacleNearby && !starNearby;
    });

    if (safeLanes.length === 0) return;

    const lane = safeLanes[
        Math.floor(Math.random() * safeLanes.length)
    ];

    collectibles.push({
        lane: lane,
        depth: 0,
        type: "gold"
    });
}

function drawStar(x, y, size, color) {
    ctx.fillStyle = color;
    ctx.font = "bold " + size + "px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", x, y);
}

function updateCollectibles(deltaTime) {
    starTimer += deltaTime;

    if (starTimer >= 2.2) {
        createCollectible();
        starTimer = 0;
    }

    for (let i = collectibles.length - 1; i >= 0; i--) {
        const item = collectibles[i];

        item.depth += deltaTime * getObstacleSpeed() * 0.85;

        const road = project(item.depth);
        const x = laneX(item.lane, item.depth);

        drawStar(x, road.y, STAR_SIZE, "#ffd166");

        const nearPlayer =
            item.depth >= 0.88 &&
            item.depth <= 1.02;

        const touchesBall =
            Math.abs(ballX - x) < ballRadius + 20;

        if (nearPlayer && touchesBall) {
            stars++;
            collectibles.splice(i, 1);
            updateStats();
            continue;
        }

        if (item.depth > 1.12) {
            collectibles.splice(i, 1);
        }
    }
}

function gameLoop(timestamp) {
    if (!running || paused) return;

    let deltaTime = 0;

    if (lastTime !== 0) {
        deltaTime = Math.min(
            (timestamp - lastTime) / 1000,
            0.04
        );
    }

    lastTime = timestamp;
    score += deltaTime;

    if (score < 5) {
        speedLevel = 1;
    } else if (score < 10) {
        speedLevel = 2;
    } else {
        speedLevel = 3;
    }

    drawRoad(deltaTime);

    // Keyboard movement.
    if (keys.ArrowLeft || keys.a) {
        targetX -= 400 * deltaTime;
    }

    if (keys.ArrowRight || keys.d) {
        targetX += 400 * deltaTime;
    }

    // Keep the ball inside the road.
    const road = project((ballY - horizon) / (H - horizon));
    const roadEdge = road.width / 2 - ballRadius - 10;

    targetX = Math.max(
        roadCenter - roadEdge,
        Math.min(roadCenter + roadEdge, targetX)
    );

    ballX += (targetX - ballX) * Math.min(1, deltaTime * 14);

    updateObstacles(deltaTime);

    if (!running) return;

    updateCollectibles(deltaTime);
    drawBall();
    updateStats();

    animationId = requestAnimationFrame(gameLoop);
}

function endGame() {
    if (!running) return;

    running = false;
    paused = false;

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    animationId = null;

    const finalTime = Math.floor(score);
    const bestTime = getBestTime();

    document.getElementById("finalscore").textContent =
        finalTime + "s";

    document.getElementById("finalstars").textContent = stars;

    if (finalTime > bestTime) {
        try {
            localStorage.setItem("rollingBallBest", finalTime);
        } catch (error) {
            // The game can still run if saving is unavailable.
        }

        document.getElementById("resultmessage").textContent =
            "NEW BEST TIME! Great job!";
    } else {
        document.getElementById("resultmessage").textContent =
            "Try again and beat your record!";
    }

    updateBestTime();

    document.getElementById("pauseoverlay").classList.add("hidden");

    // Show Game Over on its own screen.
    document.getElementById("gamescene").classList.add("hidden");
    document.getElementById("gameover").classList.remove("hidden");
}

function togglePause() {
    if (!running && !paused) return;

    if (paused) {
        paused = false;
        lastTime = 0;

        document.getElementById("pauseoverlay").classList.add("hidden");
        document.getElementById("pausebutton").textContent = "Ⅱ PAUSE";

        animationId = requestAnimationFrame(gameLoop);
    } else {
        paused = true;

        if (animationId !== null) {
            cancelAnimationFrame(animationId);
        }

        animationId = null;

        document.getElementById("pauseoverlay").classList.remove("hidden");
        document.getElementById("pausebutton").textContent = "▶ RESUME";
    }
}

function changeScene(scene) {
    running = false;
    paused = false;

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    animationId = null;

    keys.ArrowLeft = false;
    keys.ArrowRight = false;
    keys.a = false;
    keys.d = false;

    document.getElementById("menu").classList.toggle(
        "hidden",
        scene !== "menu"
    );

    document.getElementById("gamescene").classList.toggle(
        "hidden",
        scene !== "gamescene"
    );

    document.getElementById("gameover").classList.toggle(
        "hidden",
        scene !== "gameover"
    );

    document.getElementById("pauseoverlay").classList.add("hidden");
    document.getElementById("pausebutton").textContent = "Ⅱ PAUSE";

    updateBestTime();
}

function moveBall(direction) {
    if (!running || paused) return;

    targetX += direction * 150;

    const road = project((ballY - horizon) / (H - horizon));
    const roadEdge = road.width / 2 - ballRadius - 10;

    targetX = Math.max(
        roadCenter - roadEdge,
        Math.min(roadCenter + roadEdge, targetX)
    );
}

// Keyboard controls.
document.addEventListener("keydown", function(event) {
    if (
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.code === "Space"
    ) {
        event.preventDefault();
    }

    if (event.code === "Space" && !event.repeat) {
        if (running || paused) {
            togglePause();
        }

        return;
    }

    if (
        event.key === "ArrowLeft" ||
        event.key.toLowerCase() === "a"
    ) {
        keys.ArrowLeft = event.key === "ArrowLeft";
        keys.a = event.key.toLowerCase() === "a";
    }

    if (
        event.key === "ArrowRight" ||
        event.key.toLowerCase() === "d"
    ) {
        keys.ArrowRight = event.key === "ArrowRight";
        keys.d = event.key.toLowerCase() === "d";
    }
});

document.addEventListener("keyup", function(event) {
    if (event.key === "ArrowLeft") keys.ArrowLeft = false;
    if (event.key.toLowerCase() === "a") keys.a = false;
    if (event.key === "ArrowRight") keys.ArrowRight = false;
    if (event.key.toLowerCase() === "d") keys.d = false;
});

// Stop movement when the browser loses focus.
window.addEventListener("blur", function() {
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
    keys.a = false;
    keys.d = false;
});

// Button controls.
document.getElementById("startBtn").addEventListener("click", startGame);
document.getElementById("pausebutton").addEventListener("click", togglePause);
document.getElementById("resumeBtn").addEventListener("click", togglePause);
document.getElementById("restartBtn").addEventListener("click", startGame);

document.getElementById("menuBtn").addEventListener("click", function() {
    changeScene("menu");
});

document.getElementById("pauseMenuBtn").addEventListener("click", function() {
    changeScene("menu");
});

document.getElementById("leftBtn").addEventListener("click", function() {
    moveBall(-1);
});

document.getElementById("rightBtn").addEventListener("click", function() {
    moveBall(1);
});

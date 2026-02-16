const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const finalScoreElement = document.getElementById('final-score');
const overlay = document.getElementById('game-overlay');
const restartBtn = document.getElementById('restart-btn');
const overlayTitle = document.getElementById('overlay-title');
const muteBtn = document.getElementById('mute-btn');

// Audio
const soundManager = new SoundManager();

// Game constants
const GRID_SIZE = 20;
const TILE_COUNT = canvas.width / GRID_SIZE;
const GAME_SPEED = 220;
const ROCK_COUNT = 5; // Number of rocks

// Game state
let score = 0;
let highScore = localStorage.getItem('snakeHighScore') || 0;
let snake = [];
let rocks = [];
let food = { x: 0, y: 0 };
let currency = 0;
let boxCost = 10;
let nextCostInfo = 10; // To track the logic 10, 20, 30...
let unlockedColors = []; // To track unlocked colors if we differentiate, or just blind randomization
let dx = 0;
let dy = 0;
let gameLoop;
let isGameRunning = false;
let changingDirection = false; // Prevent multiple turns in one tick

// Initialize high score display
highScoreElement.textContent = highScore;

// Colors from CSS
const COLORS = {
    snakeHead: '#2563eb', // Blue
    snakeBody: '#60a5fa', // Light Blue
    food: '#f87171',
    rock: '#94a3b8', // Gray
    boardBg: '#ffffff'
};

function initGame() {
    snake = [
        { x: 10, y: 10 },
        { x: 10, y: 11 },
        { x: 10, y: 12 }
    ];
    score = 0;
    dx = 0;
    dy = -1;
    scoreElement.textContent = score;
    rocks = []; // Clear rocks on reset
    placeFood();
    isGameRunning = true;
    changingDirection = false;
    overlay.classList.add('hidden');

    // Start BGM if not muted
    if (!soundManager.isMuted) {
        soundManager.playBGM();
    }

    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(gameStep, GAME_SPEED);
}

function showStartScreen() {
    overlayTitle.style.display = 'none'; // Hide title on start
    finalScoreElement.parentElement.style.display = 'none'; // Hide score
    restartBtn.textContent = "Start Game";
    overlay.classList.remove('hidden');
}

function gameStep() {
    if (!isGameRunning) return;

    if (hasGameEnded()) {
        gameOver();
        return;
    }

    changingDirection = false;
    moveSnake();
    checkFood();
    draw();
}

function draw() {
    // Clear canvas
    ctx.fillStyle = COLORS.boardBg;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Food (Apple)
    ctx.font = `${GRID_SIZE}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("🍎", food.x * GRID_SIZE + GRID_SIZE / 2, food.y * GRID_SIZE + GRID_SIZE / 2 + 2);

    // Draw Rocks
    ctx.fillStyle = COLORS.rock;
    rocks.forEach(rock => {
        drawRoundedRect(rock.x * GRID_SIZE, rock.y * GRID_SIZE, GRID_SIZE - 2, GRID_SIZE - 2, 6);
    });

    // Draw Snake
    snake.forEach((segment, index) => {
        ctx.fillStyle = index === 0 ? COLORS.snakeHead : COLORS.snakeBody;
        drawRoundedRect(segment.x * GRID_SIZE, segment.y * GRID_SIZE, GRID_SIZE - 2, GRID_SIZE - 2, 6);

        // Draw eyes on head
        if (index === 0) {
            drawEyes(segment.x, segment.y);
        }
    });
}

function drawEyes(x, y) {
    ctx.fillStyle = 'white';

    // Calculate eye offsets based on direction
    let offsetX1, offsetY1, offsetX2, offsetY2;
    // Default (Up) or no movement
    if (dy === -1 || (dx === 0 && dy === 0)) {
        offsetX1 = 5; offsetY1 = 5;
        offsetX2 = 13; offsetY2 = 5;
    } else if (dy === 1) { // Down
        offsetX1 = 5; offsetY1 = 13;
        offsetX2 = 13; offsetY2 = 13;
    } else if (dx === -1) { // Left
        offsetX1 = 5; offsetY1 = 5;
        offsetX2 = 5; offsetY2 = 13;
    } else if (dx === 1) { // Right
        offsetX1 = 13; offsetY1 = 5;
        offsetX2 = 13; offsetY2 = 13;
    }

    const eyeRadius = 3.5;
    const pupilRadius = 1.5;

    // Whites
    ctx.beginPath();
    ctx.arc(x * GRID_SIZE + offsetX1, y * GRID_SIZE + offsetY1, eyeRadius, 0, Math.PI * 2);
    ctx.arc(x * GRID_SIZE + offsetX2, y * GRID_SIZE + offsetY2, eyeRadius, 0, Math.PI * 2);
    ctx.fill();

    // Pupils
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.arc(x * GRID_SIZE + offsetX1, y * GRID_SIZE + offsetY1, pupilRadius, 0, Math.PI * 2);
    ctx.arc(x * GRID_SIZE + offsetX2, y * GRID_SIZE + offsetY2, pupilRadius, 0, Math.PI * 2);
    ctx.fill();
}

function moveSnake() {
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    snake.unshift(head);
    snake.pop();
}

function hasGameEnded() {
    const head = snake[0];

    // Calculate next position to check collision BEFORE it visually overlaps
    // Actually, we just moved the snake. So we check if the new head is invalid.

    // Wall collision
    if (head.x < 0 || head.x >= TILE_COUNT || head.y < 0 || head.y >= TILE_COUNT) {
        return true;
    }

    // Self collision
    for (let i = 1; i < snake.length; i++) {
        if (head.x === snake[i].x && head.y === snake[i].y) {
            return true;
        }
    }

    // Rock collision
    for (let rock of rocks) {
        if (head.x === rock.x && head.y === rock.y) {
            return true;
        }
    }
    return false;
}

function checkFood() {
    const head = snake[0];
    if (head.x === food.x && head.y === food.y) {
        score += 10;
        scoreElement.textContent = score;

        // Add Currency
        currency += 5;
        updateCurrencyDisplay();

        soundManager.playEatSound();
        // Grow snake
        snake.push({ ...snake[snake.length - 1] });

        placeFood();

        // Difficulty Progression
        let targetRocks = 0;
        if (score >= 150) targetRocks = 10;
        else if (score >= 100) targetRocks = 8;
        else if (score >= 50) targetRocks = 5;

        if (rocks.length < targetRocks) {
            generateRocks(targetRocks);
        }

        if (score > highScore) {
            highScore = score;
            highScoreElement.textContent = highScore;
            localStorage.setItem('snakeHighScore', highScore);
        }
    }
}

function placeFood() {
    let validPosition = false;
    while (!validPosition) {
        food.x = Math.floor(Math.random() * TILE_COUNT);
        food.y = Math.floor(Math.random() * TILE_COUNT);

        validPosition = true;
        for (let segment of snake) {
            if (segment.x === food.x && segment.y === food.y) {
                validPosition = false;
                break;
            }
        }

        if (validPosition) {
            for (let rock of rocks) {
                if (rock.x === food.x && rock.y === food.y) {
                    validPosition = false;
                    break;
                }
            }
        }
    }
}

function generateRocks(targetCount) {
    // Note: We don't clear rocks here to allow growing the set of obstacles
    while (rocks.length < targetCount) {
        let rock = {
            x: Math.floor(Math.random() * TILE_COUNT),
            y: Math.floor(Math.random() * TILE_COUNT)
        };

        // Ensure rocks don't spawn on snake (safe zone around start doesn't matter mid-game, just check collision)
        let safeZone = false;
        // Keep the start safe zone just in case this is called at start, though usually it's mid-game now
        if (rock.x >= 8 && rock.x <= 12 && rock.y >= 8 && rock.y <= 14) {
            safeZone = true;
        }

        let isOnRock = rocks.some(r => r.x === rock.x && r.y === rock.y);
        let isOnSnake = snake.some(s => s.x === rock.x && s.y === rock.y);
        // Also check if it spawns on food
        let isOnFood = (rock.x === food.x && rock.y === food.y);

        if (!safeZone && !isOnRock && !isOnSnake && !isOnFood) {
            rocks.push(rock);
        }
    }
}

function gameOver() {
    isGameRunning = false;
    clearInterval(gameLoop);
    soundManager.stopBGM();
    soundManager.playGameOverSound();

    finalScoreElement.parentElement.style.display = 'block';
    finalScoreElement.textContent = score;
    overlayTitle.style.display = 'block'; // Show title again
    overlayTitle.textContent = "Game Over!";
    restartBtn.textContent = "Try Again";
    overlay.classList.remove('hidden');
}

function drawRoundedRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fill();
}

document.addEventListener('keydown', (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) > -1) {
        e.preventDefault();
    }

    if (!isGameRunning) return;
    if (changingDirection) return;

    const keyPressed = e.key;
    const goingUp = dy === -1;
    const goingDown = dy === 1;
    const goingRight = dx === 1;
    const goingLeft = dx === -1;

    if (keyPressed === 'ArrowLeft' && !goingRight) {
        dx = -1; dy = 0;
        changingDirection = true;
    }
    if (keyPressed === 'ArrowUp' && !goingDown) {
        dx = 0; dy = -1;
        changingDirection = true;
    }
    if (keyPressed === 'ArrowRight' && !goingLeft) {
        dx = 1; dy = 0;
        changingDirection = true;
    }
    if (keyPressed === 'ArrowDown' && !goingUp) {
        dx = 0; dy = 1;
        changingDirection = true;
    }
});

// Swipe Controls for Mobile
let touchStartX = 0;
let touchStartY = 0;

document.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
}, false);

document.addEventListener('touchmove', (e) => {
    // Prevent default scrolling only if the target is within the game area (canvas)
    if (e.target.id === 'gameCanvas') {
        e.preventDefault();
    }
}, { passive: false });

document.addEventListener('touchend', (e) => {
    if (!isGameRunning) return;

    let touchEndX = e.changedTouches[0].clientX;
    let touchEndY = e.changedTouches[0].clientY;

    handleSwipe(touchStartX, touchStartY, touchEndX, touchEndY);
}, false);

function handleSwipe(startX, startY, endX, endY) {
    let diffX = endX - startX;
    let diffY = endY - startY;

    // Minimum threshold to consider it a swipe
    if (Math.abs(diffX) < 30 && Math.abs(diffY) < 30) return;

    // Determine if horizontal or vertical swipe was greater
    if (Math.abs(diffX) > Math.abs(diffY)) {
        // Horizontal
        if (diffX > 0) { // Right Swipe
            if (dx === 0) { // Moving vertically
                dx = 1; dy = 0; changingDirection = true;
            }
        } else { // Left Swipe
            if (dx === 0) { // Moving vertically
                dx = -1; dy = 0; changingDirection = true;
            }
        }
    } else {
        // Vertical
        if (diffY > 0) { // Down Swipe
            if (dy === 0) { // Moving horizontally
                dx = 0; dy = 1; changingDirection = true;
            }
        } else { // Up Swipe
            if (dy === 0) { // Moving horizontally
                dx = 0; dy = -1; changingDirection = true;
            }
        }
    }
}

restartBtn.addEventListener('click', () => {
    // User interaction is required to start audio context
    if (soundManager.ctx.state === 'suspended') {
        soundManager.ctx.resume();
    }
    initGame();
});

muteBtn.addEventListener('click', () => {
    const isMuted = soundManager.toggleMute();
    muteBtn.textContent = isMuted ? "🔇 Music Off" : "🔊 Music On";
    if (!isMuted && isGameRunning) {
        soundManager.playBGM();
    } else {
        soundManager.stopBGM();
    }
});

// Store Logic
const storeBtn = document.getElementById('store-btn');
const storeModal = document.getElementById('store-modal');
const closeStoreBtn = document.getElementById('close-store-btn');
const buyBoxBtn = document.getElementById('buy-box-btn');
const currencyDisplay = document.getElementById('currency');
const boxCostDisplay = document.getElementById('box-cost');
const storeMessage = document.getElementById('store-message');

const SNAKE_COLORS = [
    { head: '#2563eb', body: '#60a5fa', name: 'Original Blue' },
    { head: '#dc2626', body: '#f87171', name: 'Ruby Red' },
    { head: '#16a34a', body: '#4ade80', name: 'Emerald Green' },
    { head: '#9333ea', body: '#c084fc', name: 'Amethyst Purple' },
    { head: '#ea580c', body: '#fb923c', name: 'Tiger Orange' },
    { head: '#db2777', body: '#f472b6', name: 'Hot Pink' },
    { head: '#ca8a04', body: '#facc15', name: 'Golden' },
    { head: '#0d9488', body: '#2dd4bf', name: 'Teal' }
];

function updateCurrencyDisplay() {
    currencyDisplay.textContent = currency;
    boxCostDisplay.textContent = boxCost;
}

storeBtn.addEventListener('click', () => {
    isGameRunning = false; // Pause game
    if (gameLoop) clearInterval(gameLoop);
    storeModal.classList.remove('hidden');
    updateCurrencyDisplay();
});

closeStoreBtn.addEventListener('click', () => {
    storeModal.classList.add('hidden');
    isGameRunning = false;
    clearInterval(gameLoop);
    showStartScreen();
});

buyBoxBtn.addEventListener('click', () => {
    if (currency >= boxCost) {
        currency -= boxCost;
        boxCost += 10; // Increase cost by 10 each time (10, 20, 30...)

        // Random Color
        const randomColor = SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)];
        COLORS.snakeHead = randomColor.head;
        COLORS.snakeBody = randomColor.body;

        storeMessage.textContent = `You got: ${randomColor.name}! 🎨`;
        storeMessage.style.color = randomColor.head;

        updateCurrencyDisplay();
        soundManager.playEatSound(); // Reuse sound for success

        // Redraw immediately to show new color if visible underneath
        draw();
    } else {
        storeMessage.textContent = "Not enough money! 💸";
        storeMessage.style.color = 'red';
    }
});

// Start with start screen
showStartScreen();

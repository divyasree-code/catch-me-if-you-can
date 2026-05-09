const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const playerScoreEl = document.getElementById('playerScore');
const highScoreEl = document.getElementById('highScore');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const finalPlayerScore = document.getElementById('finalPlayerScore');

const tileSize = 40;
const cols = canvas.width / tileSize;
const rows = canvas.height / tileSize;

let gameLoopInterval;
let gameSpeed = 130; 

let player, frog, particles;
let isPlaying = false;
let animationFrameId;

let highScore = localStorage.getItem('neonSnakeHighScore') || 0;
highScoreEl.innerText = highScore;

const COLOR_PLAYER = '#00ffff';
const COLOR_PLAYER_DARK = '#008888';
const COLOR_FROG = '#00ff00';
const COLOR_FROG_DARK = '#008800';

class Snake {
    constructor(x, y) {
        this.body = [
            { x: x, y: y },
            { x: x, y: y + 1 },
            { x: x, y: y + 2 },
            { x: x, y: y + 3 }
        ];
        this.dir = { x: 0, y: -1 };
        this.nextDir = { x: 0, y: -1 };
        this.score = 0;
        this.isDead = false;
    }

    move() {
        if (this.isDead) return;
        this.dir = this.nextDir;
        const head = this.body[0];
        const newHead = { x: head.x + this.dir.x, y: head.y + this.dir.y };
        this.body.unshift(newHead);
        this.body.pop();
    }

    grow() {
        const tail = this.body[this.body.length - 1];
        this.body.push({ ...tail });
        this.score += 10;
        if (this.score > highScore) {
            highScore = this.score;
            localStorage.setItem('neonSnakeHighScore', highScore);
            highScoreEl.innerText = highScore;
        }
    }

    draw() {
        if (this.isDead) return;
        
        const half = tileSize / 2;
        const width = tileSize - 8;
        
        // 1. Draw Depth Layer (3D effect)
        ctx.save();
        ctx.translate(0, 10);
        ctx.beginPath();
        ctx.moveTo(this.body[0].x * tileSize + half, this.body[0].y * tileSize + half);
        for(let i = 1; i < this.body.length; i++) {
            ctx.lineTo(this.body[i].x * tileSize + half, this.body[i].y * tileSize + half);
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = width;
        ctx.strokeStyle = COLOR_PLAYER_DARK;
        ctx.stroke();
        ctx.restore();

        // 2. Draw Top Layer Glow
        ctx.beginPath();
        ctx.moveTo(this.body[0].x * tileSize + half, this.body[0].y * tileSize + half);
        for(let i = 1; i < this.body.length; i++) {
            ctx.lineTo(this.body[i].x * tileSize + half, this.body[i].y * tileSize + half);
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = width;
        ctx.shadowBlur = 25;
        ctx.shadowColor = COLOR_PLAYER;
        ctx.strokeStyle = COLOR_PLAYER;
        ctx.stroke();
        
        // 3. Draw Inner Highlight for realistic glass/wet tube look
        ctx.shadowBlur = 0;
        ctx.lineWidth = width * 0.4;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.stroke();

        // 4. Draw Head Details
        const hx = this.body[0].x * tileSize + half;
        const hy = this.body[0].y * tileSize + half;
        ctx.save();
        ctx.translate(hx, hy);
        
        let angle = 0;
        if (this.dir.x === 1) angle = 0;
        else if (this.dir.x === -1) angle = Math.PI;
        else if (this.dir.y === -1) angle = -Math.PI/2;
        else if (this.dir.y === 1) angle = Math.PI/2;
        ctx.rotate(angle);

        // Head Shape (slightly wider to look like a realistic snake head)
        ctx.fillStyle = COLOR_PLAYER;
        ctx.beginPath();
        ctx.ellipse(2, 0, width/2 + 2, width/2 + 6, 0, 0, Math.PI*2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#050510'; // dark void eyes
        ctx.beginPath();
        ctx.arc(4, -7, 4, 0, Math.PI*2); // right eye
        ctx.fill();
        ctx.beginPath();
        ctx.arc(4, 7, 4, 0, Math.PI*2); // left eye
        ctx.fill();
        
        // Eye glowing reflections
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(5, -8, 1.5, 0, Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(5, 6, 1.5, 0, Math.PI*2);
        ctx.fill();

        // Tongue Flicking Animation
        const tongueFlick = Math.sin(Date.now() / 80) > 0 ? 12 : 0;
        if (tongueFlick > 0) {
            ctx.strokeStyle = '#ff0055'; 
            ctx.lineWidth = 2.5;
            ctx.lineJoin = 'miter';
            ctx.lineCap = 'square';
            ctx.beginPath();
            ctx.moveTo(width/2 + 4, 0);
            ctx.lineTo(width/2 + 4 + tongueFlick, 0);
            ctx.lineTo(width/2 + 4 + tongueFlick + 5, -4); // fork left
            ctx.moveTo(width/2 + 4 + tongueFlick, 0);
            ctx.lineTo(width/2 + 4 + tongueFlick + 5, 4); // fork right
            ctx.stroke();
        }
        ctx.restore();
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x * tileSize + tileSize / 2;
        this.y = y * tileSize + tileSize / 2;
        this.color = color;
        this.vx = (Math.random() - 0.5) * 15;
        this.vy = (Math.random() - 0.5) * 15;
        this.life = 1;
        this.decay = Math.random() * 0.04 + 0.02;
        this.size = Math.random() * 4 + 2;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;
    }
    
    draw() {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
    }
}

function initGame() {
    player = new Snake(Math.floor(cols/2), Math.floor(rows/2) + 2);
    particles = [];
    frog = { x: 0, y: 0, cooldown: 0 };
    spawnFrog();
    updateScoreBoard();
    isPlaying = true;
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    if (gameLoopInterval) clearInterval(gameLoopInterval);
    gameLoopInterval = setInterval(gameTick, gameSpeed);
    
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    renderLoop();
}

function spawnFrog() {
    let valid = false;
    let attempts = 0;
    while (!valid && attempts < 100) {
        let newX = Math.floor(Math.random() * cols);
        let newY = Math.floor(Math.random() * rows);
        
        let dist = 10;
        if (player && player.body && player.body.length > 0) {
            dist = Math.abs(player.body[0].x - newX) + Math.abs(player.body[0].y - newY);
        }
        
        // Spawn far away from the snake
        if (dist > 5 || attempts > 50) {
            const onPlayer = player ? player.body.some(s => s.x === newX && s.y === newY) : false;
            if (!onPlayer) {
                frog.x = newX;
                frog.y = newY;
                frog.cooldown = 40; // ~4 seconds before it can jump again
                valid = true;
            }
        }
        attempts++;
    }
}

function createExplosion(x, y, color) {
    for (let i = 0; i < 30; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function checkCollisions() {
    if (player.isDead) return false;
    const head = player.body[0];
    
    // Wall collision
    if (head.x < 0 || head.x >= cols || head.y < 0 || head.y >= rows) {
        return true;
    }
    
    // Self collision
    for (let i = 1; i < player.body.length; i++) {
        if (head.x === player.body[i].x && head.y === player.body[i].y) {
            return true;
        }
    }
    
    return false;
}

function gameTick() {
    if (!isPlaying) return;
    
    player.move();
    
    // Check if ate the frog
    if (player.body[0].x === frog.x && player.body[0].y === frog.y) {
        player.grow();
        createExplosion(frog.x, frog.y, COLOR_FROG);
        spawnFrog();
        updateScoreBoard();
        
        // Speed up gradually
        if (gameSpeed > 50) {
            gameSpeed -= 2;
            clearInterval(gameLoopInterval);
            gameLoopInterval = setInterval(gameTick, gameSpeed);
        }
    } else {
        // Check if frog should jump away!
        let dist = Math.abs(player.body[0].x - frog.x) + Math.abs(player.body[0].y - frog.y);
        if (dist <= 2 && frog.cooldown <= 0) {
            // Frog gets scared and jumps away!
            createExplosion(frog.x, frog.y, '#ffffff'); // Cloud of dust/smoke
            spawnFrog();
        }
    }
    
    if (frog.cooldown > 0) {
        frog.cooldown--;
    }
    
    if (checkCollisions()) {
        createExplosion(player.body[0].x, player.body[0].y, '#ffffff');
        endGame();
    }
}

function updateScoreBoard() {
    playerScoreEl.innerText = player.score;
}

function endGame() {
    isPlaying = false;
    player.isDead = true;
    clearInterval(gameLoopInterval);
    finalPlayerScore.innerText = player.score;
    setTimeout(() => {
        gameOverScreen.classList.remove('hidden');
    }, 600);
}

function drawFrog() {
    if (!frog) return;
    
    const px = frog.x * tileSize;
    const py = frog.y * tileSize;
    const size = tileSize - 8;
    const offset = 4;
    const depth = 8;
    
    // Breathing effect: Heavy panting if on cooldown, slow breathing if rested
    const breatheSpeed = frog.cooldown > 0 ? 80 : 250;
    const pulse = Math.sin(Date.now() / breatheSpeed) * 2;
    
    // Legs (Background layer)
    ctx.fillStyle = COLOR_FROG_DARK;
    ctx.beginPath(); ctx.ellipse(px + offset - 2, py + offset + size*0.3, size*0.15, size*0.1, Math.PI/4, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + offset + size + 2, py + offset + size*0.3, size*0.15, size*0.1, -Math.PI/4, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + offset + 2, py + offset + size*0.9, size*0.2, size*0.12, Math.PI/6, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + offset + size - 2, py + offset + size*0.9, size*0.2, size*0.12, -Math.PI/6, 0, Math.PI*2); ctx.fill();

    // 3D Shadow/Depth for the main body
    ctx.fillStyle = COLOR_FROG_DARK;
    ctx.beginPath();
    ctx.ellipse(px + offset + size/2, py + offset + size/2 + depth, size/2 + pulse, size/2.5 + pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glow for the top face
    ctx.shadowBlur = 20;
    ctx.shadowColor = COLOR_FROG;
    
    // Top face of body
    ctx.fillStyle = COLOR_FROG;
    ctx.beginPath();
    ctx.ellipse(px + offset + size/2, py + offset + size/2, size/2 + pulse, size/2.5 + pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.shadowBlur = 0; 
    
    // Eyes
    ctx.fillStyle = COLOR_FROG;
    ctx.beginPath(); ctx.arc(px + offset + size*0.25, py + offset + size*0.1, size*0.18, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + offset + size*0.75, py + offset + size*0.1, size*0.18, 0, Math.PI*2); ctx.fill();
    
    // Pupils (Look towards the player!)
    let lookX = 0;
    let lookY = 0;
    if (player && player.body.length > 0) {
        const dx = player.body[0].x - frog.x;
        const dy = player.body[0].y - frog.y;
        const mag = Math.sqrt(dx*dx + dy*dy) || 1;
        lookX = (dx / mag) * 2;
        lookY = (dy / mag) * 2;
    }
    
    ctx.fillStyle = '#050510'; 
    ctx.beginPath(); ctx.arc(px + offset + size*0.25 + lookX, py + offset + size*0.08 + lookY, size*0.08, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + offset + size*0.75 + lookX, py + offset + size*0.08 + lookY, size*0.08, 0, Math.PI*2); ctx.fill();
}

function renderLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (isPlaying || player?.isDead) {
        drawFrog();
        player.draw();
    }
    
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw();
        if (particles[i].life <= 0) {
            particles.splice(i, 1);
        }
    }
    
    if (isPlaying || particles.length > 0 || player?.isDead) {
        animationFrameId = requestAnimationFrame(renderLoop);
    }
}

window.addEventListener('keydown', (e) => {
    if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].indexOf(e.code) > -1) {
        e.preventDefault();
    }
    
    if (!isPlaying) return;
    
    // Prevent 180-degree immediate reverse turns which kill the snake instantly
    switch(e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
            if (player.dir.y !== 1) player.nextDir = {x: 0, y: -1};
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            if (player.dir.y !== -1) player.nextDir = {x: 0, y: 1};
            break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
            if (player.dir.x !== 1) player.nextDir = {x: -1, y: 0};
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            if (player.dir.x !== -1) player.nextDir = {x: 1, y: 0};
            break;
    }
});

startBtn.addEventListener('click', initGame);
restartBtn.addEventListener('click', () => {
    gameSpeed = 130; 
    initGame();
});

particles = [];

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const modeEl = document.getElementById('mode');
  const aiStateEl = document.getElementById('aiState');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const startButton = document.getElementById('startButton');
  const autoButton = document.getElementById('autopilotButton');
  const pauseButton = document.getElementById('pauseButton');
  const restartButton = document.getElementById('restartButton');
  const logEl = document.getElementById('log');

  const W = canvas.width, H = canvas.height, groundY = 420;
  let running = false, paused = false, autopilot = true;
  let score = 0, best = 0, speed = 5.2, spawnTimer = 0, lastTime = 0;
  let obstacles = [], particles = [], distance = 0;
  const player = { x: 125, y: groundY - 54, w: 38, h: 54, vy: 0, grounded: true, jumpFlash: 0 };

  function reset() {
    score = 0; speed = 5.2; spawnTimer = 45; obstacles = []; particles = []; distance = 0;
    player.y = groundY - player.h; player.vy = 0; player.grounded = true; player.jumpFlash = 0;
    scoreEl.textContent = '000000';
    log('Simulation reset. ' + (autopilot ? 'Autopilot ready.' : 'Manual controls ready.'));
  }
  function log(message) { logEl.textContent = message; }
  function setAuto(value) {
    autopilot = value; autoButton.classList.toggle('active', value);
    autoButton.querySelector('b').textContent = value ? 'ON' : 'OFF';
    modeEl.textContent = value ? 'AUTOPILOT' : 'MANUAL';
    aiStateEl.textContent = value ? 'AI DRIVER ONLINE' : 'MANUAL CONTROL';
    log(value ? 'Capri autopilot is scanning for obstacles.' : 'Manual mode enabled. Press SPACE or ↑ to jump.');
  }
  function jump() {
    if (!running || paused || !player.grounded) return;
    player.vy = -14.8; player.grounded = false; player.jumpFlash = 10;
    for (let i = 0; i < 8; i++) particles.push({x:player.x+12,y:groundY-4,vx:(Math.random()-.5)*3,vy:-Math.random()*3,life:22});
  }
  function start() { reset(); running = true; paused = false; overlay.classList.add('hidden'); pauseButton.textContent = 'Ⅱ PAUSE'; lastTime = performance.now(); requestAnimationFrame(loop); }
  function endGame() { running = false; overlay.classList.remove('hidden'); overlayTitle.textContent = 'RUN ENDED'; overlayText.textContent = `Score: ${Math.floor(score)}. Start again and let Capri have another run.`; startButton.textContent = 'RESTART RUN ↗'; log('Run complete. Capri is ready for another attempt.'); }

  function spawnObstacle() {
    const tall = Math.random() > 0.45;
    const w = tall ? 28 : 42, h = tall ? 55 + Math.random()*25 : 32;
    obstacles.push({x:W+30,y:groundY-h,w,h,passed:false});
    spawnTimer = 78 + Math.random()*52 - Math.min(score/80,25);
  }
  function intersects(a,b) { return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }

  function update(dt) {
    if (!running || paused) return;
    const step = Math.min(dt/16.67, 2.2);
    distance += speed*step;
    speed = Math.min(10.5, 5.2 + score/650);
    score += step*0.52;
    scoreEl.textContent = String(Math.floor(score)).padStart(6,'0');
    best = Math.max(best, Math.floor(score)); bestEl.textContent = String(best).padStart(6,'0');

    // Autopilot decision: jump when the nearest obstacle enters a safe trigger zone.
    if (autopilot && player.grounded) {
      const nearest = obstacles.find(o => o.x + o.w > player.x);
      if (nearest) {
        const gap = nearest.x - (player.x + player.w);
        const reaction = 100 + speed*3.5;
        if (gap > 0 && gap < reaction) {
          jump();
          aiStateEl.textContent = 'OBSTACLE DETECTED';
        }
      }
    }

    player.vy += 0.72*step;
    player.y += player.vy*step;
    if (player.y + player.h >= groundY) { player.y=groundY-player.h; player.vy=0; player.grounded=true; }
    if (player.jumpFlash>0) player.jumpFlash-=step;

    spawnTimer -= step;
    if (spawnTimer <= 0) spawnObstacle();
    obstacles.forEach(o => { o.x -= speed*step; if (!o.passed && o.x+o.w<player.x) {o.passed=true;} });
    obstacles = obstacles.filter(o => o.x + o.w > -20);
    particles.forEach(p => {p.x+=p.vx*step;p.y+=p.vy*step;p.vy+=.14*step;p.life-=step;});
    particles = particles.filter(p=>p.life>0);

    const hitbox = {x:player.x+5,y:player.y+4,w:player.w-10,h:player.h-7};
    for (const obstacle of obstacles) if (intersects(hitbox, obstacle)) { endGame(); break; }
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0,0,0,H); grad.addColorStop(0,'#091426'); grad.addColorStop(.68,'#12152d'); grad.addColorStop(1,'#111323'); ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
    // Star field
    for(let i=0;i<65;i++){const x=(i*137 - distance*.18)%(W+10),y=(i*71)%300;ctx.fillStyle=i%3?'#50708f':'#ff70d2';ctx.globalAlpha=.25+(i%4)*.13;ctx.fillRect((x+W+10)%(W+10),y,2,2);}ctx.globalAlpha=1;
    // Distant skyline
    for(let i=0;i<18;i++){const bw=42+(i%4)*12,bh=90+(i*37)%150,x=((i*72-distance*.32)%(W+90)+W+90)%(W+90)-30;ctx.fillStyle=i%2?'#111e37':'#17213c';ctx.fillRect(x,groundY-bh,bw,bh);ctx.fillStyle=i%3?'#4dd9df':'#ff4fb8';ctx.globalAlpha=.35;for(let wy=groundY-bh+14;wy<groundY-10;wy+=22)for(let wx=x+9;wx<x+bw-5;wx+=15)ctx.fillRect(wx,wy,4,7);ctx.globalAlpha=1;}
    // Horizon glow
    const glow=ctx.createLinearGradient(0,groundY-35,0,groundY+8);glow.addColorStop(0,'#ff4fb833');glow.addColorStop(1,'#62f5ee00');ctx.fillStyle=glow;ctx.fillRect(0,groundY-35,W,43);
    ctx.fillStyle='#151e31';ctx.fillRect(0,groundY,W,H-groundY);
    ctx.strokeStyle='#5af3ed';ctx.globalAlpha=.6;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,groundY);ctx.lineTo(W,groundY);ctx.stroke();ctx.globalAlpha=1;
    ctx.strokeStyle='#35465f';ctx.lineWidth=1;ctx.setLineDash([28,22]);ctx.lineDashOffset=-distance;ctx.beginPath();ctx.moveTo(0,groundY+53);ctx.lineTo(W,groundY+53);ctx.stroke();ctx.setLineDash([]);
  }
  function drawPlayer() {
    const x=player.x,y=player.y;
    ctx.save();ctx.shadowBlur=20;ctx.shadowColor='#62f5ee';
    // legs and body are a simple glowing runner silhouette
    ctx.fillStyle='#62f5ee';ctx.fillRect(x+10,y+19,22,29);
    ctx.fillStyle='#ff54c4';ctx.fillRect(x+12,y+2,19,18);
    ctx.fillStyle='#0b1627';ctx.fillRect(x+16,y+7,11,4);
    ctx.fillStyle='#62f5ee';ctx.fillRect(x+3,y+25,9,7);ctx.fillRect(x+29,y+25,10,7);
    ctx.fillStyle='#ff54c4';const legOffset=Math.sin(distance*.13)*5;ctx.fillRect(x+11,y+45,8,10+legOffset);ctx.fillRect(x+24,y+45,8,10-legOffset);
    ctx.restore();
    if(player.jumpFlash>0){ctx.strokeStyle='#ff54c4';ctx.globalAlpha=player.jumpFlash/10;ctx.beginPath();ctx.arc(x+19,y+28,42,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
  }
  function drawObstacles() { obstacles.forEach(o=>{ctx.save();ctx.shadowBlur=18;ctx.shadowColor='#ff4fb8';ctx.fillStyle='#ff4fb8';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.fillStyle='#ffd3f1';ctx.fillRect(o.x+5,o.y+6,4,Math.max(8,o.h-12));ctx.restore();}); }
  function drawParticles(){particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life/22);ctx.fillStyle='#62f5ee';ctx.fillRect(p.x,p.y,3,3);});ctx.globalAlpha=1;}
  function draw() { drawBackground();drawObstacles();drawPlayer();drawParticles(); if(paused&&running){ctx.fillStyle='#050913aa';ctx.fillRect(0,0,W,H);ctx.fillStyle='#62f5ee';ctx.font='bold 34px system-ui';ctx.textAlign='center';ctx.fillText('PAUSED',W/2,H/2);ctx.textAlign='left';} }
  function loop(now) { if(!running)return;const dt=now-(lastTime||now);lastTime=now;update(dt);draw();if(running)requestAnimationFrame(loop); }

  startButton.addEventListener('click',start);
  autoButton.addEventListener('click',()=>setAuto(!autopilot));
  pauseButton.addEventListener('click',()=>{if(!running)return;paused=!paused;pauseButton.textContent=paused?'▶ RESUME':'Ⅱ PAUSE';log(paused?'Simulation paused.':'Simulation resumed.');if(!paused){lastTime=performance.now();requestAnimationFrame(loop);}else draw();});
  restartButton.addEventListener('click',start);
  window.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();if(!running)start();else jump();}});
  draw();
})();

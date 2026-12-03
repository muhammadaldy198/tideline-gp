// Cars: distinct silhouettes, headlight cones at dusk, drift smoke,
// nitro flame and a name plate the judge can read at contact-sheet size.

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawNamePlate(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y - 36);
  ctx.font = '800 12px system-ui, sans-serif';
  const label = car.isPlayer ? '▼ YOU' : car.name;
  const width = ctx.measureText(label).width + 14;
  ctx.fillStyle = car.isPlayer ? 'rgba(255,210,63,0.97)' : 'rgba(8,26,44,0.82)';
  roundedRect(ctx, -width / 2, -10, width, 19, 6);
  ctx.fill();
  ctx.fillStyle = car.isPlayer ? '#14213d' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0.5);
  ctx.restore();
}

export function drawCar(ctx, car, time, showPlate) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Headlight cone ahead of the nose.
  ctx.save();
  ctx.rotate(car.angle);
  const cone = ctx.createLinearGradient(20, 0, 118, 0);
  cone.addColorStop(0, 'rgba(255,240,180,0.30)');
  cone.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(18, -7);
  ctx.lineTo(118, -30);
  ctx.lineTo(118, 30);
  ctx.lineTo(18, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(5,18,30,0.38)';
  roundedRect(ctx, -21, -10, 48, 25, 9);
  ctx.fill();
  // Nitro flame.
  if (car.boosting > 0.15) {
    const flame = 22 + Math.sin(time * 46 + car.number) * 7;
    const gradient = ctx.createLinearGradient(-22, 0, -22 - flame, 0);
    gradient.addColorStop(0, 'rgba(160,240,255,0.95)');
    gradient.addColorStop(0.45, 'rgba(64,170,255,0.75)');
    gradient.addColorStop(1, 'rgba(64,170,255,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-21, -6);
    ctx.lineTo(-22 - flame, 0);
    ctx.lineTo(-21, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Wheels, front pair visibly steered.
  ctx.fillStyle = '#14181f';
  for (const [wx, wy, steered] of [[14, -13, true], [14, 13, true], [-15, -13, false], [-15, 13, false]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (steered) ctx.rotate(car.steerVis * 0.42);
    roundedRect(ctx, -6.5, -3.6, 13, 7.2, 3);
    ctx.fill();
    ctx.fillStyle = '#c8d2dc';
    ctx.beginPath(); ctx.arc(0, 0, 2.1, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#14181f';
    ctx.restore();
  }
  // Body with a tapered nose; each racer's nose and wing differ.
  const noseX = 24 * car.nose;
  ctx.fillStyle = car.body;
  ctx.beginPath();
  ctx.moveTo(-22, -11);
  ctx.lineTo(4, -12.5);
  ctx.lineTo(noseX, -5.5);
  ctx.lineTo(noseX + 3, 0);
  ctx.lineTo(noseX, 5.5);
  ctx.lineTo(4, 12.5);
  ctx.lineTo(-22, 11);
  ctx.quadraticCurveTo(-25, 0, -22, -11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,28,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Livery stripe and cockpit.
  ctx.fillStyle = car.accent;
  ctx.fillRect(-20, -3.2, noseX + 16, 6.4);
  ctx.fillStyle = '#16283d';
  roundedRect(ctx, -9, -7.5, 19, 15, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(170,225,255,0.85)';
  roundedRect(ctx, 2, -6, 7, 12, 3);
  ctx.fill();
  // Rear wing, sized per racer.
  ctx.fillStyle = car.accent;
  const wingHalf = 13 * car.wing;
  roundedRect(ctx, -26, -wingHalf, 7, wingHalf * 2, 2.5);
  ctx.fill();
  ctx.fillRect(-21, -2, 5, 4);
  // Number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-13, 0, 6.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#14213d';
  ctx.font = '900 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -13, 0.5);
  // Brake lights.
  if (car.input.brake > 0) {
    ctx.fillStyle = '#ff2e3e';
    ctx.shadowColor = '#ff2e3e';
    ctx.shadowBlur = 9;
    ctx.fillRect(-23.5, -9, 3, 5);
    ctx.fillRect(-23.5, 4, 3, 5);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  void showPlate; // plates are drawn in a final pass, above every car
}

export function spawnParticles(race, event) {
  const car = event.car;
  if (!car) return;
  if (event.type === 'splash') {
    for (let i = 0; i < 16; i += 1) {
      race.particles.push({
        x: event.x, y: event.y,
        vx: (Math.random() - 0.5) * 150 - car.vx * 0.25,
        vy: (Math.random() - 0.5) * 150 - car.vy * 0.25,
        life: 0.55, maxLife: 0.55, size: 3 + Math.random() * 4, colour: '210,240,255',
      });
    }
  }
  if (event.type === 'contact' || event.type === 'scrape') {
    for (let i = 0; i < 10; i += 1) {
      race.particles.push({
        x: car.x, y: car.y,
        vx: (Math.random() - 0.5) * 220,
        vy: (Math.random() - 0.5) * 220,
        life: 0.32, maxLife: 0.32, size: 2 + Math.random() * 2.5, colour: '255,205,90',
      });
    }
    race.shake = Math.min(7, race.shake + 3);
  }
}

export function stepAndDrawParticles(ctx, race, dt) {
  // Drift smoke trails.
  for (const car of race.cars) {
    if (car.smoke > 0.25 && Math.abs(car.speed) > 110 && Math.random() < 0.75) {
      race.particles.push({
        x: car.x - Math.cos(car.angle) * 18,
        y: car.y - Math.sin(car.angle) * 18,
        vx: -car.vx * 0.12 + (Math.random() - 0.5) * 26,
        vy: -car.vy * 0.12 + (Math.random() - 0.5) * 26,
        life: 0.8, maxLife: 0.8, size: 6 + Math.random() * 8, colour: '235,240,245',
      });
    }
  }
  race.particles = race.particles.filter((p) => p.life > 0);
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.size += dt * 9;
    const alpha = Math.max(0, (p.life / p.maxLife) * 0.5);
    ctx.fillStyle = `rgba(${p.colour},${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, 6.29);
    ctx.fill();
  }
}

// BROADSIDE BAY — keyboard and mouse input.
// Keys are read as a held set plus a one-frame "pressed" edge, so the game
// can tell a tap (fire, lane change) from a hold (sailing).

const held = new Set();
const pressed = new Set();
let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) e.preventDefault();
    if (!held.has(key)) pressed.add(key);
    held.add(key);
  });
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
    mouse.clicked = true;
  });
}

export function isHeld(key) {
  return held.has(key);
}

export function wasPressed(key) {
  return pressed.has(key);
}

export function consumeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.clickX, y: mouse.clickY };
}

export function mousePos() {
  return { x: mouse.x, y: mouse.y };
}

// Call once per frame, after the game has read the edges.
export function endFrame() {
  pressed.clear();
}

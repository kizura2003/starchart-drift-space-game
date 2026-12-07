// input.js — keyboard + mouse, translated into plain intents for main.js.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    keys,
    mouse: { x: 640, y: 360, down: false, clicked: false },
    consumePress(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    held(...codes) {
      return codes.some((c) => keys.has(c));
    },
    endFrame() {
      pressed.clear();
      input.mouse.clicked = false;
    },
  };

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener("mousemove", (e) => Object.assign(input.mouse, toCanvas(e)));
  canvas.addEventListener("mousedown", (e) => {
    Object.assign(input.mouse, toCanvas(e));
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener("mouseup", () => { input.mouse.down = false; });
  return input;
}

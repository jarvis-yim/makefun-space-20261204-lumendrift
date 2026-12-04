// Keyboard and mouse input. Keys are tracked by code so arrows and WASD
// both work; the mouse gives a world position for click-to-target and a
// hold-to-mine button. Nothing here knows what the keys do.

import { KEYS } from './config.js';

export function createInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    // One-shot actions, consumed by the game loop each tick.
    pressed: new Set(),
  };
}

function keySet(list, code) {
  return list.includes(code);
}

/** Read the held keys as a control bundle the ship understands. */
export function readControls(input) {
  const keys = input.keys;
  const has = (list) => list.some((code) => keys.has(code));
  return {
    thrust: has(KEYS.thrust),
    brake: has(KEYS.brake),
    left: has(KEYS.left),
    right: has(KEYS.right),
    scan: has(KEYS.scan),
    mine: has(KEYS.mine) || input.mouse.down,
  };
}

/** True once for a key pressed since the last tick (pause, restart, map). */
export function wasPressed(input, list) {
  return list.some((code) => input.pressed.has(code));
}

/** True once for a mouse click since the last tick. */
export function wasClicked(input) {
  return input.mouse.clicked;
}

/** Clear the one-shot presses after the loop has read them. */
export function clearPressed(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

export function attachInput(input, element) {
  const onKeyDown = (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    input.pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  };
  const onKeyUp = (event) => {
    input.keys.delete(event.code);
  };
  const onMouseMove = (event) => {
    const rect = element.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  };
  const onMouseDown = (event) => {
    onMouseMove(event);
    input.mouse.down = true;
    input.mouse.downOnCanvas = true;
  };
  const onMouseUp = (event) => {
    onMouseMove(event);
    input.mouse.down = false;
    // Only a press that began on the canvas counts as a game click: a
    // click on a HUD button (Launch, Fly again) must not also retarget.
    if (input.mouse.downOnCanvas) {
      input.mouse.clicked = true;
      input.mouse.clickX = input.mouse.x;
      input.mouse.clickY = input.mouse.y;
    }
    input.mouse.downOnCanvas = false;
  };
  const onBlur = () => {
    input.keys.clear();
    input.mouse.down = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  element.addEventListener('mousemove', onMouseMove);
  element.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    element.removeEventListener('mousemove', onMouseMove);
    element.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', onBlur);
  };
}

export { keySet };

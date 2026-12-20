export function bindHoldControls(root, input) {
  const activePointers = new Map();
  const holdButtons = root.querySelectorAll('[data-hold]');
  const start = (event) => {
    const button = event.currentTarget;
    const name = button.dataset.hold;
    event.preventDefault();
    event.stopPropagation();
    button.setPointerCapture?.(event.pointerId);
    activePointers.set(event.pointerId, { name, button });
    button.classList.add('is-held');
    input.setTouchButton(name, true);
  };
  const end = (event) => {
    const record = activePointers.get(event.pointerId);
    if (!record) return;
    activePointers.delete(event.pointerId);
    record.button.classList.remove('is-held');
    const stillHeld = [...activePointers.values()].some((pointer) => pointer.name === record.name);
    input.setTouchButton(record.name, stillHeld);
  };

  holdButtons.forEach((button) => {
    button.addEventListener('pointerdown', start);
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
    button.addEventListener('lostpointercapture', end);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  });

  const steering = root.querySelector('[data-steer-axis]');
  const updateSteering = () => input.setTouchSteer(Number(steering.value));
  steering?.addEventListener('input', updateSteering);
  steering?.addEventListener('pointerup', () => {
    steering.value = '0';
    updateSteering();
  });
  steering?.addEventListener('pointercancel', () => {
    steering.value = '0';
    updateSteering();
  });

  return () => {
    holdButtons.forEach((button) => {
      button.removeEventListener('pointerdown', start);
      button.removeEventListener('pointerup', end);
      button.removeEventListener('pointercancel', end);
      button.removeEventListener('lostpointercapture', end);
    });
    steering?.removeEventListener('input', updateSteering);
    activePointers.clear();
    input.setTouchSteer(0);
  };
}

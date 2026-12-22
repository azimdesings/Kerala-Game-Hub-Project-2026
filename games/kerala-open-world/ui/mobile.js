export function createControls() {
  const state = {
    forward: false, reverse: false, left: false, right: false,
    run: false, jump: false, brake: false, handbrake: false,
    cameraX: 0, cameraY: 0, lookActive: false, stickX: 0, stickY: 0, carSteer: 0, carSteerTarget: 0, driving: false
  };
  const keyMap = {
    KeyW: "forward", ArrowUp: "forward", KeyS: "reverse", ArrowDown: "reverse",
    KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
    ShiftLeft: "run", ShiftRight: "run", Space: "jump"
  };
  addEventListener("keydown", e => {
    const key=e.code;
    if(keyMap[key]){
      if(state.driving || key.startsWith("Arrow") || key==="Space") e.preventDefault();
      state[keyMap[key]]=true;
    }
  });
  addEventListener("keyup", e => {
    const key=e.code;if(keyMap[key])state[keyMap[key]]=false;
  });
  const clearMotion = () => {
    for (const key of Object.values(keyMap)) state[key] = false;
    for (const key of ["forward","reverse","left","right","run","jump","brake","handbrake"]) state[key] = false;
    state.stickX = 0; state.stickY = 0;
    state.carSteer = 0; state.carSteerTarget = 0;
    const wheel = document.getElementById("steeringWheel");
    if (wheel) wheel.style.transform = "rotate(0deg)";
    state.cameraX = 0; state.cameraY = 0; state.lookActive = false;
    const knobEl = document.getElementById("stickKnob");
    if (knobEl) knobEl.style.transform = "translate(0,0)";
  };
  addEventListener("blur", clearMotion);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clearMotion(); });

  const holdButtons = document.querySelectorAll("[data-hold]");
  for (const button of holdButtons) {
    const action = button.dataset.hold;
    button.addEventListener("pointerdown", e => {
      e.preventDefault(); button.setPointerCapture?.(e.pointerId); state[action] = true;
    });
    const release = e => { e.preventDefault?.(); state[action] = false; };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  }

  const stick = document.getElementById("moveStick");
  const knob = document.getElementById("stickKnob");
  let stickPointer = null;
  const moveStick = e => {
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const max = Math.max(1, Math.min(r.width, r.height) * 0.34);
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx *= max / len; dy *= max / len; }
    state.stickX = dx / max;
    state.stickY = -dy / max;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  stick.addEventListener("pointerdown", e => {
    e.preventDefault(); stickPointer = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e);
  });
  stick.addEventListener("pointermove", e => { if (e.pointerId === stickPointer) moveStick(e); });
  const resetStick = e => {
    if (e.pointerId !== stickPointer) return;
    stickPointer = null; state.stickX = 0; state.stickY = 0; knob.style.transform = "translate(0,0)";
  };
  stick.addEventListener("pointerup", resetStick);
  stick.addEventListener("pointercancel", resetStick);
  addEventListener("pointerup", resetStick);
  addEventListener("pointercancel", resetStick);

  const steeringWheel = document.getElementById("steeringWheel");
  if (steeringWheel) {
    let wheelPointer = null, wheelLastAngle = 0, wheelStartSteer = 0, wheelAccumulated = 0;
    const angleAt = e => {
      const rect = steeringWheel.getBoundingClientRect();
      return Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2));
    };
    const updateWheel = e => {
      if (e.pointerId !== wheelPointer) return;
      let step = angleAt(e) - wheelLastAngle;
      while (step > Math.PI) step -= Math.PI * 2;
      while (step < -Math.PI) step += Math.PI * 2;
      wheelLastAngle = angleAt(e);
      wheelAccumulated = Math.max(-Math.PI * 3, Math.min(Math.PI * 3, wheelAccumulated + step));
      state.carSteerTarget = Math.max(-1, Math.min(1, wheelStartSteer + wheelAccumulated / (Math.PI * 3)));
      steeringWheel.style.transform = `rotate(${state.carSteerTarget * 540}deg)`;
    };
    steeringWheel.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      wheelPointer = e.pointerId;
      wheelLastAngle = angleAt(e);
      wheelAccumulated = 0;
      wheelStartSteer = state.carSteerTarget;
      steeringWheel.setPointerCapture(e.pointerId);
      steeringWheel.classList.add("active");
    });
    steeringWheel.addEventListener("pointermove", updateWheel);
    const releaseWheel = e => {
      if (e.pointerId !== wheelPointer) return;
      wheelPointer = null;
      state.carSteerTarget = 0;
      steeringWheel.classList.remove("active");
      steeringWheel.style.transform = "rotate(0deg)";
    };
    steeringWheel.addEventListener("pointerup", releaseWheel);
    steeringWheel.addEventListener("pointercancel", releaseWheel);
    steeringWheel.addEventListener("lostpointercapture", releaseWheel);
  }

  const look = document.getElementById("lookZone");
  let lookPointer = null, lastX = 0, lastY = 0;
  look.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return;
    lookPointer = e.pointerId; lastX = e.clientX; lastY = e.clientY;
    look.setPointerCapture(e.pointerId); state.lookActive = true;
  });
  look.addEventListener("pointermove", e => {
    if (e.pointerId !== lookPointer) return;
    state.cameraX += e.clientX - lastX; state.cameraY += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
  });
  const stopLook = e => { if (e.pointerId === lookPointer) { lookPointer = null; state.lookActive = false; } };
  look.addEventListener("pointerup", stopLook);
  look.addEventListener("pointercancel", stopLook);
  addEventListener("pointerup", stopLook);
  addEventListener("pointercancel", stopLook);

  addEventListener("mousemove", e => {
    if (document.pointerLockElement === document.getElementById("renderCanvas")) {
      state.cameraX += e.movementX;
      state.cameraY += e.movementY;
    }
  });

  state.reset = () => {
    clearMotion();
    stickPointer = null; lookPointer = null;
    for (const button of holdButtons) {
      const action = button.dataset.hold;
      if (action) state[action] = false;
    }
  };
  state.consumeCamera = () => {
    const value = { x: state.cameraX, y: state.cameraY };
    state.cameraX = 0; state.cameraY = 0;
    return value;
  };
  state.getMove = () => {
    if (state.driving) {
      state.carSteer += (state.carSteerTarget - state.carSteer) * 0.24;
      if (Math.abs(state.carSteerTarget - state.carSteer) < 0.002) state.carSteer = state.carSteerTarget;
    }
    // On foot, keep the existing mobile joystick + keyboard mapping.
    // In a vehicle, keyboard steering must remain available on desktop even though
    // the mobile steering-wheel element exists in the DOM.
    const keyboardSteer = (state.right ? 1 : 0) - (state.left ? 1 : 0);
    const axisX = state.driving
      ? (keyboardSteer !== 0 ? keyboardSteer : (steeringWheel ? state.carSteer : 0))
      : Math.max(-1, Math.min(1, state.stickX + (state.right ? 1 : 0) - (state.left ? 1 : 0)));
    const axisY = Math.max(-1, Math.min(1, state.stickY + (state.forward ? 1 : 0) - (state.reverse ? 1 : 0)));
    // Vehicle pedals/keyboard directions are explicit inputs. Do not infer
    // reverse from the combined walking/joystick axis: S must always request reverse.
    const forwardCommand = state.driving ? (state.forward || state.stickY > 0.16) : axisY > 0.16;
    const reverseCommand = state.driving ? (state.reverse || state.stickY < -0.16) : axisY < -0.16;
    return {
      axisX, axisY,
      forward: forwardCommand, reverse: reverseCommand,
      left: axisX < -0.2, right: axisX > 0.2,
      run: state.run, jump: state.jump, brake: state.brake, handbrake: state.handbrake
    };
  };
  return state;
}

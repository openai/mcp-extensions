import {
  CanvasTexture,
  type Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from "three";

export function createMicrophone() {
  const viewport = document.getElementById("viewport")!;
  const hint = document.getElementById("mic-hint")!;
  const status = document.getElementById("mic-status")!;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 196;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let audio: AudioContext | undefined;
  let stream: MediaStream | undefined;
  let frame = 0;
  let current: Group | null = null;
  let screen: MeshStandardMaterial | undefined;
  let diaphragm: Mesh | undefined;
  let restingY = 0;

  function stop(message = "") {
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
    void audio?.close();
    audio = undefined;
    if (diaphragm) diaphragm.position.y = restingY;
    if (screen?.emissiveMap) {
      screen.emissiveMap.dispose();
      screen.emissiveMap = null;
      screen.emissive.set(0);
      screen.needsUpdate = true;
    }
    hint.textContent = "Click to start listening";
    status.textContent = message;
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      status.textContent = "Microphone access is unavailable in this view.";
      return;
    }
    let context: AudioContext;
    try {
      context = new AudioContext();
    } catch {
      status.textContent = "Audio is unavailable in this view.";
      return;
    }
    audio = context;
    hint.textContent = "Click to cancel";
    status.textContent = "Waiting for microphone access…";
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      // The user may have left the part while the permission prompt was open.
      if (context !== audio) {
        input.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = input;
      input.getAudioTracks()[0].onended = () => {
        if (context === audio) stop("Microphone disconnected.");
      };
      await context.resume();
      if (context !== audio) return;
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(input).connect(analyser);
      hint.textContent = "Click to stop listening";
      status.textContent = "Listening · Audio stays on this device.";
      const samples = new Float32Array(analyser.fftSize);
      const ctx = canvas.getContext("2d")!;
      const { width, height } = canvas;
      if (screen) {
        const texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        texture.flipY = false;
        screen.emissiveMap = texture;
        screen.emissive.set(0xffffff);
        screen.needsUpdate = true;
      }
      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, "#38faff");
      gradient.addColorStop(0.5, "#bc8cff");
      gradient.addColorStop(1, "#ff51bd");
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 9;
      ctx.lineJoin = "round";
      ctx.shadowColor = "#bc55ff";
      ctx.shadowBlur = 12;
      function draw() {
        frame = requestAnimationFrame(draw);
        analyser.getFloatTimeDomainData(samples);
        if (diaphragm) {
          // The glTF node's parent uses meters. Exaggerate the travel for visibility.
          const travel = reducedMotion.matches
            ? 0
            : Math.abs(Math.tanh(samples[0] * 8)) * 0.00024;
          diaphragm.position.y = restingY + travel;
        }
        if (!screen?.emissiveMap) return;
        ctx.clearRect(0, 0, width, height);
        ctx.beginPath();
        for (let i = 0; i < samples.length; i++) {
          const y = 0.5 - 0.46 * Math.tanh(samples[i] * 10);
          ctx.lineTo((i * width) / (samples.length - 1), y * height);
        }
        ctx.stroke();
        screen.emissiveMap.needsUpdate = true;
      }
      draw();
    } catch (error) {
      if (context !== audio) return;
      stop(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Microphone access blocked. Check your permissions."
          : "Couldn’t start the microphone. Check your input device.",
      );
    }
  }

  function toggle() {
    if (audio) stop();
    else void start();
  }
  function onKey(event: KeyboardEvent) {
    if (event.target !== viewport || event.key !== "Enter" || event.repeat)
      return;
    event.preventDefault();
    toggle();
  }
  const hide = () => stop();
  const visibility = () => {
    if (document.hidden) stop();
  };
  window.addEventListener("pagehide", hide);
  document.addEventListener("visibilitychange", visibility);
  return {
    show(partId: string | undefined, model: Group | null) {
      const supported =
        partId === "part_micro_controller" ||
        partId === "part_studio_microphone" ||
        partId === "part_waveform_display";
      const next = supported ? model : null;
      if (current === next) return;
      stop();
      current = next;
      screen = undefined;
      diaphragm = undefined;
      const pressKey = () => toggle();
      current?.traverse((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        if (
          mesh.name.startsWith("Waveform_screen") &&
          mesh.material instanceof MeshStandardMaterial
        ) {
          screen = mesh.material;
          if (partId === "part_waveform_display")
            mesh.userData.onPress = toggle;
        } else if (/^microphone_(keycap|solid)/i.test(mesh.name)) {
          mesh.userData.onPress = pressKey;
        } else if (
          /^(Microphone_(block|shell)|Acoustic_felt)/.test(mesh.name)
        ) {
          mesh.userData.onPress = toggle;
          if (mesh.name.startsWith("Acoustic_felt")) {
            diaphragm = mesh;
            restingY = mesh.position.y;
          }
        }
      });
      if (screen || diaphragm) {
        viewport.tabIndex = 0;
        viewport.setAttribute(
          "aria-label",
          "3D part viewer. Press Enter to toggle the microphone.",
        );
        viewport.onkeydown = onKey;
      } else {
        viewport.removeAttribute("tabindex");
        viewport.setAttribute("aria-label", "3D part viewer");
        viewport.onkeydown = null;
      }
    },
    dispose() {
      viewport.onkeydown = null;
      stop();
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", visibility);
    },
  };
}

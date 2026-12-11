const CODE_RE = /^\d{6}$/;

export function parsePairingPayload(raw, allowedOrigins) {
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    throw new Error("二维码内容不是有效的配对数据。");
  }

  if (!payload || payload.v !== 1 || payload.type !== "susu-remote-pairing") {
    throw new Error("不支持的二维码格式或版本。");
  }
  if (typeof payload.handoff !== "string" || typeof payload.code !== "string" ||
      typeof payload.nonce !== "string" || payload.nonce.length < 8) {
    throw new Error("二维码缺少必要的配对字段。");
  }
  if (!CODE_RE.test(payload.code)) {
    throw new Error("二维码中的配对码格式错误。");
  }

  let url;
  try {
    url = new URL(payload.handoff);
  } catch {
    throw new Error("二维码配对地址无效。");
  }
  const origins = new Set((allowedOrigins || []).map((origin) => new URL(origin).origin));
  if (url.protocol !== "https:" || !origins.has(url.origin)) {
    throw new Error("二维码来源不受信任，已拒绝打开。");
  }
  return Object.freeze({
    version: payload.v,
    code: payload.code,
    nonce: payload.nonce,
    handoff: url.toString()
  });
}

export function mountPairingUI(root, options = {}) {
  if (!root) throw new TypeError("A root element is required.");
  const onManualCode = options.onManualCode || (() => {});
  const onQrPayload = options.onQrPayload || (() => {});
  const allowedOrigins = options.allowedOrigins || [];
  let stream = null;
  let scanFrame = null;

  root.innerHTML = `
    <section class="rc-pairing" aria-labelledby="rc-title">
      <h2 id="rc-title">连接 Windows 电脑</h2>
      <p class="rc-subtitle">选择一种配对方式。两种方式使用同一配对流程。</p>
      <div class="rc-methods">
        <article class="rc-method">
          <h3>方式一：二维码扫描</h3>
          <p>扫描电脑控制端显示的二维码。</p>
          <button type="button" data-action="scan">打开摄像头扫码</button>
          <video data-camera playsinline muted hidden></video>
          <p data-camera-status role="status" aria-live="polite"></p>
        </article>
        <article class="rc-method">
          <h3>方式二：手动输入配对码</h3>
          <p>输入 Windows 电脑端显示的六位数字。</p>
          <form data-manual-form>
            <label for="rc-code">六位配对码</label>
            <input id="rc-code" name="code" inputmode="numeric" autocomplete="one-time-code"
              pattern="[0-9]{6}" maxlength="6" minlength="6" placeholder="例如：123456" required />
            <button type="submit">提交配对码</button>
          </form>
        </article>
      </div>
      <p class="rc-notice" data-status role="status" aria-live="polite">
        扫码或输入配对码只会发起待确认请求；必须在 Windows 电脑上批准后才能连接。
      </p>
    </section>`;

  const video = root.querySelector("[data-camera]");
  const cameraStatus = root.querySelector("[data-camera-status]");
  const status = root.querySelector("[data-status]");
  const scanButton = root.querySelector('[data-action="scan"]');

  function stopCamera() {
    if (scanFrame !== null) cancelAnimationFrame(scanFrame);
    scanFrame = null;
    if (stream) stream.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    video.hidden = true;
    scanButton.disabled = false;
  }

  async function scanLoop(detector) {
    if (!stream) return;
    try {
      const results = await detector.detect(video);
      if (results.length) {
        const parsed = parsePairingPayload(results[0].rawValue, allowedOrigins);
        stopCamera();
        status.textContent = "二维码有效，正在提交配对请求…";
        await onQrPayload(parsed);
        status.textContent = "配对请求已提交。请在 Windows 电脑上确认授权。";
        return;
      }
    } catch (error) {
      if (error instanceof Error && /二维码|配对地址|来源|版本/.test(error.message)) {
        cameraStatus.textContent = error.message;
      } else {
        cameraStatus.textContent = "暂时无法识别二维码，请调整距离或使用手动输入。";
      }
    }
    scanFrame = requestAnimationFrame(() => scanLoop(detector));
  }

  scanButton.addEventListener("click", async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraStatus.textContent = "当前环境不支持摄像头，请使用六位配对码。";
      return;
    }
    if (!("BarcodeDetector" in window)) {
      cameraStatus.textContent = "当前浏览器不支持二维码识别，请使用六位配对码。";
      return;
    }
    try {
      scanButton.disabled = true;
      cameraStatus.textContent = "正在请求摄像头权限…";
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      cameraStatus.textContent = "请将电脑屏幕上的二维码放入取景框。";
      const detector = new BarcodeDetector({ formats: ["qr_code"] });
      scanLoop(detector);
    } catch {
      stopCamera();
      cameraStatus.textContent = "无法启动摄像头。请检查权限，或使用手动配对码。";
    }
  });

  root.querySelector("[data-manual-form]").addEventListener("submit", async (event) => {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get("code").trim();
    if (!CODE_RE.test(code)) {
      status.textContent = "请输入准确的六位数字配对码。";
      return;
    }
    try {
      status.textContent = "正在提交配对请求…";
      await onManualCode(code);
      status.textContent = "配对请求已提交。请在 Windows 电脑上确认授权。";
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "配对请求失败，请重试。";
    }
  });

  return { stop: stopCamera };
}

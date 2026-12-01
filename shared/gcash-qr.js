/* Shared GCash image viewer for POS and Transaction Records. */
(() => {
  "use strict";
  const imageUrl = new URL("../Assets/QR-Sample.jpg", document.currentScript.src).href;
  const style = document.createElement("style");
  style.textContent = `
    body.pw-system .pw-gcash-qr {
      display: block; width: 145px !important; max-width: 145px !important; height: 205px !important; margin: 10px auto 18px; flex: 0 0 auto;
      padding: 0; border: 1px solid #cfdeeb; border-radius: 12px;
      background: #fff; overflow: hidden; cursor: zoom-in;
    }
    body.pw-system .pw-gcash-qr img {
      display: block; width: 100%; height: 100%; object-fit: contain;
      border-radius: inherit;
    }
    body.pw-system .pw-gcash-qr:focus-visible {
      outline: 2px solid #2176ac; outline-offset: 3px;
    }
    body.pw-system dialog.pw-qr-viewer {
      position: fixed; inset: 0; width: max-content; height: max-content; border: 0; padding: 0; margin: auto; background: transparent;
      max-width: 94vw; max-height: 94dvh; overflow: auto; color: white;
    }
    body.pw-system dialog.pw-qr-viewer::backdrop { background: rgba(8, 23, 40, .60); }
    body.pw-system .pw-qr-viewer .pw-qr-controls {
      display: flex; justify-content: flex-end; padding: 0 2px 10px;
    }
    body.pw-system .pw-qr-viewer .pw-qr-close {
      display: inline-flex; align-items: center; justify-content: center;
      width: 38px; height: 38px; padding: 0; border: 1px solid #d4dfeb;
      border-radius: 50%; background: #fff; color: #163b5f;
      font: 28px/1 Arial, sans-serif; cursor: pointer;
    }
    body.pw-system .pw-qr-viewer .pw-qr-close:focus-visible {
      outline: 3px solid #7acbff; outline-offset: 2px;
    }
    body.pw-system .pw-qr-viewer .pw-qr-image {
      display: block; width: auto; height: auto; max-width: 90vw;
      max-height: calc(94dvh - 58px); border-radius: 14px;
      background: white; object-fit: contain;
    }
  `;
  document.head.appendChild(style);
  let viewer;
  let trigger;
  function close() {
    viewer.close();
    if (trigger?.isConnected) trigger.focus();
  }
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-gcash-qr]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    if (!viewer) {
      viewer = document.createElement("dialog");
      viewer.className = "pw-qr-viewer";
      viewer.setAttribute("aria-label", "GCash payment QR code");
      viewer.innerHTML = `<div class="pw-qr-controls"><button type="button" class="pw-qr-close" aria-label="Close enlarged QR code">×</button></div>
        <img class="pw-qr-image" alt="GCash payment QR code">`;
      viewer.querySelector("img").src = imageUrl;
      viewer.querySelector("button").addEventListener("click", close);
      viewer.addEventListener("click", event => {
        event.stopPropagation();
        if (event.target !== viewer) return;
        const box = viewer.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) close();
      });
      viewer.addEventListener("keydown", event => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      });
      viewer.addEventListener("cancel", event => {
        event.preventDefault();
        close();
      });
      document.body.appendChild(viewer);
    }
    trigger = button;
    if (!viewer.open) viewer.showModal();
  }, true);
})();

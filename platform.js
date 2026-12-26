'use strict';

/* OPI Platform · v6.0 RC1
   Centralized capability detection for iOS web/PWA and Windows PWA. */
function isIOS(){ return /iphone|ipad|ipod/i.test(navigator.userAgent)||(/Macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1); }
function isMobile() { return matchMedia('(max-width: 760px)').matches; }
function isStandaloneApp(){ return matchMedia('(display-mode: standalone)').matches || navigator.standalone===true; }
function isWindowsPWA(){ return isStandaloneApp() && !isIOS() && /Windows/i.test(navigator.userAgent||''); }
function reduceMotion() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }

/* iOS instalada en pantalla de inicio: mide cuánto queda entre el final de la zona fija y
   el final real de la pantalla (ver home.css). Se mide en vez de darlo por hecho porque
   depende del modelo y de la versión de iOS. */
function syncIOSGap() {
  const root = document.documentElement;
  let gap = 0;
  if (isIOS() && isStandaloneApp() && matchMedia('(orientation: portrait)').matches) {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    gap = Math.round(screen.height - probe.getBoundingClientRect().bottom);
    probe.remove();
  }
  // Fuera de lo que mide una barra de estado no es este desfase, sino otra cosa.
  root.style.setProperty('--ios-gap', `${gap >= 10 && gap <= 80 ? gap : 0}px`);
}
if (isIOS()) {
  document.addEventListener('DOMContentLoaded', syncIOSGap);
  for (const event of ['load', 'resize', 'pageshow', 'orientationchange']) window.addEventListener(event, () => setTimeout(syncIOSGap, 60));
}

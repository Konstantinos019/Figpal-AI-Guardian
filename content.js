// content.js — DS Guardian entry point
// Bootstraps the FigPal namespace and starts the injector.

(function () {
  'use strict';

  // Global namespace
  window.FigPal = window.FigPal || {};
  const FP = window.FigPal;

  // Start the injector (launches the iframe panel into Figma)
  if (FP.injector && FP.injector.start) {
    FP.injector.start();
  }
})();

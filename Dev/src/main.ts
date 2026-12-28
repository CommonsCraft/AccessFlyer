// @module: accessflyer.main
// @purpose: Browser entry point mounting AccessFlyer and registering the offline service worker.
// @depends-on: core/pwaRegister, features/ui/appUi, styles/main.css
// @exports: none

import "./styles/main.css";
import { registerServiceWorker } from "./core/pwaRegister";
import { mountAccessFlyerApp } from "./features/ui/appUi";

const root = document.getElementById("app");
if (!root) {
  throw new Error("AccessFlyer mount root #app not found.");
}

mountAccessFlyerApp(root);
registerServiceWorker();

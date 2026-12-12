/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent<object, object, unknown>;
  export default component;
}

/** `version` from package.json, set by Vite `define` (LST-20; LST-21 shows it in About). */
declare const __APP_VERSION__: string;

/** Epoch ms when the app was built, set by Vite `define` (LST-21; shown in About). */
declare const __BUILD_DATE__: number;

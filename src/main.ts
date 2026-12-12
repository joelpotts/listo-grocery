import { createPinia } from 'pinia';
import { createApp } from 'vue';

import '@/styles/tokens.css';
import '@/styles/base.css';

import App from '@/App.vue';
import { initTheme } from '@/composables/useTheme';
import { setupPwa } from '@/pwa';
import { router } from '@/router';

// The page already has the right theme from theme-init.js: don't wait for IndexedDB.
void initTheme();

if (import.meta.env.PROD) {
  setupPwa();
}

createApp(App).use(createPinia()).use(router).mount('#app');

import { createRouter, createWebHistory } from 'vue-router';
import type { RouteRecordRaw } from 'vue-router';

/** The app's routes; LST-03 replaces them. */
export const routes: RouteRecordRaw[] = [
  { path: '/', component: () => import('@/views/ListsView.vue') },
];

export const router = createRouter({ history: createWebHistory(), routes });

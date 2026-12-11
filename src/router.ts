import { createRouter, createWebHistory } from 'vue-router';
import type { RouteRecordRaw } from 'vue-router';

import type { NavArea } from '@/components/navItems';

declare module 'vue-router' {
  interface RouteMeta {
    /** The main area this route belongs to; `null` for none (not found). */
    area: NavArea | null;
    /** No app bar, menu or navbar (shopping mode). */
    hideNav?: true;
  }
}

/** The app's routes (PLAN §7.1). A story replaces only its own view's import. */
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'lists',
    component: () => import('@/views/ListsView.vue'),
    meta: { area: 'lists' },
  },
  {
    path: '/lists/:id',
    name: 'list',
    component: () => import('@/views/ListBuildView.vue'),
    meta: { area: 'lists' },
  },
  {
    path: '/lists/:id/shop',
    name: 'shop',
    component: () => import('@/views/ListShopView.vue'),
    meta: { area: 'lists', hideNav: true },
  },
  {
    path: '/archive',
    name: 'archive',
    component: () => import('@/views/ArchiveView.vue'),
    meta: { area: 'lists' },
  },
  {
    path: '/library',
    name: 'library',
    component: () => import('@/views/LibraryView.vue'),
    meta: { area: 'library' },
    children: [
      {
        path: ':sectionId',
        name: 'section',
        component: () => import('@/views/SectionView.vue'),
        meta: { area: 'library' },
      },
    ],
  },
  {
    path: '/import',
    name: 'import',
    component: () => import('@/views/ImportView.vue'),
    meta: { area: 'import' },
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { area: 'settings' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { area: null },
  },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (_to, _from, savedPosition) => savedPosition ?? { top: 0 },
});

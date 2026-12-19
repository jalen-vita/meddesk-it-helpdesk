/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base keeps asset URLs working on GitHub Pages project sites
// (https://<user>.github.io/meddesk-it-helpdesk/) and during local preview.
export default defineConfig({
  plugins: [react()],
  base: './',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      colors: {
        panel: '#0f1419',
        surface: '#151b23',
        border: '#232d3a',
        muted: '#8b9db8',
        safe: '#10b981',
        caution: '#f59e0b',
        danger: '#ef4444',
        bot: '#3b82f6',
      },
    },
  },
  plugins: [],
}

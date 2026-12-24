import { createApp } from 'vue';
import App from './App.vue';
import { initTheme } from './composables/useTheme.js';
import './styles/tokens.css';

initTheme();
createApp(App).mount('#app');

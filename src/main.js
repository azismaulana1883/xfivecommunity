import { createApp } from 'vue';
import axios from 'axios';
import App from './App.vue';
import router from './router';
import { installGlobalApiInterceptor } from '@/utils/apiUrl';

// Menangani routing API secara adaptif:
// - Di Vercel: relative path diteruskan oleh vercel.json
// - Di Rumahweb / Hosting terpisah: diarahkan ke VITE_API_URL / window.__XFIVE_API_URL__ / api.<domain>
installGlobalApiInterceptor(axios);
axios.defaults.withCredentials = false;

const app = createApp(App);
app.use(router);
app.mount('#app');


import type { NextConfig } from 'next';
import { API_URL } from './src/lib/api-url';

const config: NextConfig = {
  devIndicators: false, // sidebar'dagi Trash tugmasini to'sib qo'yadi; xatolar baribir ko'rinadi
  // Brauzer API'ga shu domen orqali murojaat qiladi: cookie first-party bo'ladi, CORS kerak emas.
  rewrites: async () => [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }],
};

export default config;

import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initPWAOfflineSupport} from './utils/pwaOffline';

initPWAOfflineSupport();

createRoot(document.getElementById('root')!).render(<App />);

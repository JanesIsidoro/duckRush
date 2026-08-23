import './style.css';
import { showLandingScreen } from './screens/LandingScreen';

const joinMatch = window.location.pathname.match(/^\/join\/([A-Za-z0-9]+)/);
const joinCode = joinMatch ? joinMatch[1].toUpperCase() : undefined;

showLandingScreen(joinCode);

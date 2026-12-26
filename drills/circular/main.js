// drills/circular/main.js: starts Drill 2 on the page.
import { mountDrill } from '../engine/ui.js';
import drill, { kinematicsOnly } from './drill.js';

// ?forces=0: velocity and acceleration only, for the pages before forces are taught (Bridges 7 and 8, the study page for Test 1)
mountDrill(new URLSearchParams(location.search).get('forces') === '0' ? kinematicsOnly : drill);

import {createRoot} from 'react-dom/client';
import Cellar from './cellar';
import './globals.css';
import './atmosphere.css';
import './journal.css';
import './cellar-life.css';
import './explore.css';
import './comparison.css';
import './evening.css';
import './onboarding.css';
import './brand.css';

// Never restore a signed-out collection from the browser's back-forward cache.
window.addEventListener('pageshow', e=>{if(e.persisted) location.reload()});
const send = window.fetch.bind(window);
window.fetch = async (...args) => {
  const response = await send(...args);
  if(response.status===401 && response.headers.get('X-Cellar-Session')==='expired') {
    location.replace('/');
  }
  return response;
};
createRoot(document.getElementById('root')!).render(<Cellar/>);

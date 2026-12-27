import { render } from 'preact';
import { App } from './ui/App';
import './ui/styles/index.css';

// The page chooses where a screen starts. After a reload the browser would go back to the old place,
// and that can happen after the first screen has moved to the top.
history.scrollRestoration = 'manual';

render(<App />, document.getElementById('root')!);

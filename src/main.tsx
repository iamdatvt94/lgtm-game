import { render } from 'preact';
import { App } from './ui/App';
import { firstLanguage } from './ui/language';
import './ui/styles/index.css';

// The page chooses where a screen starts. After a reload the browser would go back to the old place,
// and that can happen after the first screen has moved to the top.
history.scrollRestoration = 'manual';
// Going back over the link that skips to the input also goes back to the top.
addEventListener('popstate', () => location.hash || scrollTo(0, 0));

void firstLanguage().then((language) =>
  render(<App firstLanguage={language} />, document.getElementById('root')!),
);

import { createComponent as c, themeRoot } from '@nominy/babel-extension-frontend';
themeRoot(document.body, '#0f766e');
document.body.classList.add('bui-page');
const shell = c('settings-shell');
shell.append(c('header', { children: [c('title', { text: 'Babel Review Grader' })] }),
  c('body', { children: [
    c('notice', { text: 'Needs Babel Review Helper. After an update, reload both extensions.' }),
    c('card', { children: [c('title', { text: 'How to use' }), c('hint', { text: 'Magic Review grades automatically. To grade by hand, open the feedback form and click Grade review.' })] }),
    c('card', { children: [c('title', { text: 'Your notes stay yours' }), c('hint', { text: 'Only ratings change. Notes are kept, and nothing is submitted for you.' })] }),
    c('hint', { text: 'Uses the server and OpenRouter key set in Review Helper. Transcripts are sent there when grading. Audio is not graded.' })
  ] }));
document.body.append(shell);

(() => {
  'use strict';

  // Only public page controls are used. No requests, audio uploads, or generated answers.
  const INSTANCE = '__babelEvalQuiz';
  window[INSTANCE]?.destroy();
  if (document.getElementById('babel-eval-panel')) return;
  const STORAGE = 'babel-eval-quiz-v2';
  const modes = window.__babelEvalModes;
  const QUESTIONS = [
    {
      text: 'Did the speaker accurately read the spoken form phrase?',
      description: 'Сравни запись с текстом Spoken Form. Да — фраза прочитана правильно. Нет — есть ошибки, пропуски или лишние слова.'
    },
    {
      text: 'Is the spoken form a standard or typical way of saying the written form in this context?',
      description: 'Сравни Spoken Form с Written Form и учти Preamble. Да — это обычный, корректный способ прочитать запись в данном контексте. Нет — форма неправильная или неестественная.'
    },
    {
      text: 'Does the full sentence make sense and is it realistic?',
      description: 'Оцени смысл всего предложения с учётом Preamble. Да — ситуация понятна и правдоподобна. Нет — предложение бессмысленно, противоречиво или нереалистично.'
    },
    {
      text: 'Does the spoken sentence sound robotic or fake?',
      description: 'Оцени звучание: интонацию, ритм, паузы и артефакты. Да — речь звучит роботизированно или искусственно. Нет — звучит естественно. Здесь «Да» означает наличие проблемы.'
    }
  ];
  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
  const onWorkPage = () => /\/work(?:\/|$)/.test(location.pathname);
  const readStored = key => { try { return sessionStorage.getItem(`${STORAGE}:${key}`); } catch { return null; } };
  const store = (key, value) => { try { sessionStorage.setItem(`${STORAGE}:${key}`, value); } catch { /* Optional persistence. */ } };
  let active = false;
  let phase = active ? 'waiting' : 'off';
  let task = null;
  let index = 0;
  let answers = Array(4).fill(null);
  let message = '';
  let lastSubmitted = readStored('submitted');
  let candidateKey = '';
  let candidateSince = 0;
  let epoch = 0;
  let busy = false;
  let lastRender = '';
  let disposed = false;
  let progress = 0;
  const held = new Set();
  const marked = new Set();
  const markedText = new Set();

  const root = document.createElement('div');
  root.id = 'babel-eval-panel';
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', 'Babel Eval modes');
  root.innerHTML = `
    <div class="bha-toolbar">
      <button type="button" class="bha-toggle" aria-pressed="false">Quiz Mode</button>
      <button type="button" class="bha-semi" aria-pressed="false">Semi-Auto</button>
      <button type="button" class="bha-auto" aria-pressed="false">Auto</button>
      <button type="button" class="bha-settings" title="Настройки" aria-label="Настройки">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m9 3-.7 2.2-2 .9L4 5.6 2 9l1.6 1.7v2.6L2 15l2 3.4 2.3-.5 2 .9L9 21h4l.7-2.2 2-.9 2.3.5 2-3.4-1.6-1.7v-2.6L20 9l-2-3.4-2.3.5-2-.9L13 3z"/><circle cx="11" cy="12" r="3"/></svg>
      </button>
      <span class="bha-status" role="status" aria-live="polite"></span>
    </div>
    <div class="bed-d1" hidden>
      <p class="bed-status" role="status" aria-live="polite"></p>
      <ol class="bed-choices" hidden></ol>
    </div>
    <div class="bha-content" hidden>
      <div class="bha-step"></div>
      <h2 class="bha-title"></h2>
      <p class="bha-english"></p>
      <p class="bha-description"></p>
      <div class="bha-progress" hidden><div></div></div>
      <div class="bha-options" hidden>
        <button type="button" data-answer="yes"><kbd>1</kbd> Да / Yes</button>
        <button type="button" data-answer="no"><kbd>2</kbd> Нет / No</button>
      </div>
      <div class="bha-answers"></div>
      <div class="bha-bottom">
        <button type="button" class="bha-previous">Предыдущий вопрос · 3</button>
        <button type="button" class="bha-replay">Повторить запись · R</button>
        <span>Esc — выключить</span>
      </div>
    </div>`;
  const ui = Object.fromEntries(['toggle', 'status', 'content', 'step', 'title', 'english', 'description', 'progress', 'options', 'answers', 'previous', 'replay'].map(name => [name, root.querySelector(`.bha-${name}`)]));

  function getView() {
    if (!onWorkPage()) return null;
    const heading = Array.from(document.querySelectorAll('p')).find(p => clean(p.textContent) === QUESTIONS[0].text);
    const section = heading?.closest('section');
    const fieldset = section?.querySelector(':scope > div > fieldset');
    if (!fieldset) return null;
    const container = section.parentElement;
    const source = section.previousElementSibling;
    if (!source || source.tagName !== 'DIV') return null;
    const cards = QUESTIONS.map(question => {
      const p = Array.from(fieldset.querySelectorAll('p')).find(e => clean(e.textContent) === question.text);
      const card = p?.parentElement?.parentElement?.parentElement;
      if (!card || card.querySelectorAll('input[type="radio"]').length !== 2) return null;
      const choices = {};
      for (const input of card.querySelectorAll('input[type="radio"]')) {
        const label = clean(input.closest('label')?.textContent || input.parentElement.textContent).toLowerCase();
        if (label === 'yes' || label === 'no') choices[label] = input;
      }
      return choices.yes && choices.no ? choices : null;
    });
    if (cards.some(card => !card)) return null;
    const support = document.querySelector('button[title^="Copy support ID:"]')?.title || '';
    const textBlocks = ['Preamble', 'Spoken form', 'Written form'].map(label => {
      const span = Array.from(source.querySelectorAll('span')).find(e => clean(e.textContent).toLowerCase() === label.toLowerCase());
      return span?.parentElement;
    });
    const text = textBlocks.map(block => clean(block?.textContent));
    if (!support || text.some(part => !part)) return null;
    const key = JSON.stringify([support, ...text]);
    const seek = source.querySelector('input[aria-label="Seek Audio"]');
    const play = source.querySelector('button[aria-label="Play Audio"]');
    const pause = source.querySelector('button[aria-label="Pause Audio"]');
    const loading = Boolean(source.querySelector('[aria-busy="true"]')) || /Loading audio|Загрузка аудио/i.test(source.textContent);
    const submit = Array.from(section.querySelectorAll('button')).find(b => !root.contains(b) && clean(b.textContent) === 'Submit');
    return { key, taskId: support.replace(/^Copy support ID:\s*/, '').trim(), source, section, container, fieldset, cards, seek, play, pause, loading, submit, textBlocks, mount: section, before: fieldset.parentElement };
  }

  function mount(view) {
    if (view) {
      // The site's mandatory-listen overlay belongs to the fieldset wrapper.
      // Mount alongside that wrapper so it cannot cover the mode button.
      if (root.parentElement !== view.mount) view.mount.insertBefore(root, view.before);
      root.classList.remove('bha-floating');
      const actions = view.section.querySelector(':scope > div:last-child');
      if (actions && view.submit && actions.contains(view.submit)) {
        actions.setAttribute('data-be-actions', '');
        for (const button of actions.querySelectorAll('button')) {
          const label = clean(button.textContent);
          if (label !== 'Submit' && label !== 'Skip') continue;
          let child = button;
          while (child.parentElement && child.parentElement !== actions) child = child.parentElement;
          child.setAttribute('data-be-action', label.toLowerCase());
        }
      }
      view.fieldset.setAttribute('data-bha-questions', '');
      marked.add(view.fieldset);
      for (const block of view.textBlocks) {
        block.setAttribute('data-bha-source-text', '');
        markedText.add(block);
      }
      for (const block of markedText) if (!block.isConnected) markedText.delete(block);
      for (const fieldset of marked) if (!fieldset.isConnected) marked.delete(fieldset);
    } else if (active && document.body) {
      if (root.parentElement !== document.body) document.body.appendChild(root);
      root.classList.add('bha-floating');
    } else {
      root.remove();
    }
    document.documentElement.toggleAttribute('data-bha-active', active);
  }

  function render() {
    const signature = JSON.stringify([active, phase, index, answers, message, progress, busy]);
    if (signature === lastRender) return;
    lastRender = signature;
    root.dataset.phase = phase;
    ui.toggle.textContent = 'Quiz Mode';
    ui.toggle.setAttribute('aria-pressed', String(active));
    ui.content.hidden = !active;
    ui.options.hidden = !active || phase !== 'question';
    ui.progress.hidden = phase !== 'listening';
    ui.progress.firstElementChild.style.width = `${progress}%`;
    ui.replay.disabled = !task || ['submitting', 'next', 'waiting', 'blocked'].includes(phase);
    ui.previous.disabled = !canGoBack();
    for (const button of ui.options.querySelectorAll('button')) {
      button.disabled = busy;
      button.setAttribute('aria-pressed', String(answers[index] !== null && answers[index] === (button.dataset.answer === 'yes')));
    }
    ui.english.hidden = true;
    ui.answers.textContent = answers.some(answer => answer !== null)
      ? answers.map((answer, i) => `${i + 1}: ${answer === null ? '—' : answer ? 'Yes' : 'No'}`).join('   ·   ') : '';
    if (!active) {
      ui.status.textContent = message;
      return;
    }
    if (phase === 'question') {
      ui.status.textContent = '1 — Да · 2 — Нет · 3 — Назад';
      ui.step.textContent = `Вопрос ${index + 1} из 4`;
      ui.title.textContent = QUESTIONS[index].text;
      ui.english.textContent = '';
      ui.description.textContent = QUESTIONS[index].description;
    } else {
      const title = {
        waiting: 'Ожидаю задание', starting: 'Готовлю запись с начала', loading: 'Загружается аудио',
        listening: 'Прослушай запись', answering: 'Сохраняю ответ',
        submitting: 'Отправляю задание', next: 'Ожидаю следующее задание',
        error: 'Нужна проверка', blocked: 'Повторная отправка остановлена'
      }[phase] || 'Quiz Mode';
      ui.status.textContent = phase === 'listening' ? `Аудио · ${progress}%` : title;
      ui.step.textContent = ['listening', 'starting', 'loading'].includes(phase) ? 'Сначала аудио' : 'Quiz Mode';
      ui.title.textContent = title;
      ui.english.textContent = '';
      ui.description.textContent = message || (phase === 'listening' ? 'Тексты остаются слева. Первый вопрос появится после окончания записи.' : '');
    }
  }

  function valid(view, token = epoch) {
    return active && !disposed && token === epoch && view && view.key === task?.key;
  }

  function fail(text, blocked = false) {
    epoch++;
    busy = false;
    phase = blocked ? 'blocked' : 'error';
    message = text;
    render();
  }

  function stop(text = '') {
    active = false;
    modes.finish('quiz');
    store('enabled', '0');
    epoch++;
    busy = false;
    phase = 'off';
    message = text;
    const view = getView();
    view?.pause?.click();
    document.documentElement.removeAttribute('data-bha-active');
    held.clear();
    mount(view);
    render();
  }

  function begin(view, replay = false) {
    epoch++;
    busy = false;
    if (!replay) {
      index = 0;
      answers = Array(4).fill(null);
    }
    task = { key: view.key, startedAt: Date.now(), zeroed: false, playClicked: false, playAttempts: 0, sawPlaying: false, sawProgress: false };
    progress = 0;
    message = '';
    phase = 'starting';
    if (lastSubmitted === view.key || sessionStorage.getItem(`babel-eval-submitted-task:${view.taskId}`)) {
      fail('Для этого задания Submit уже был нажат. Проверь результат на странице; повторной автоматической отправки не будет.', true);
      return;
    }
    view.pause?.click();
    render();
    advanceAudio(view);
  }

  function advanceAudio(view) {
    if (!valid(view)) return;
    const now = Date.now();
    const seek = view.seek;
    const duration = Number(seek?.max);
    if (phase === 'starting' || phase === 'loading') {
      // Play loads the audio on demand. Seek stays disabled until the first full listen;
      // it is not a readiness signal and must never prevent an initial Play at zero.
      const startTimeout = Math.max(90000, (duration || 0) * 5000 + 30000);
      if (now - task.startedAt > startTimeout) {
        fail('Аудио не начало воспроизводиться. Проверь загрузку или ошибку плеера и нажми «Повторить запись».');
        return;
      }
      if (!seek || !Number.isFinite(duration) || duration <= 0) {
        message = 'Жду появления дорожки и её длительности.';
        render();
        return;
      }
      const current = Number(seek.value);
      if (task.playClicked) {
        if (view.pause) task.sawPlaying = true;
        if (current > 0.02) task.sawProgress = true;
        if (task.sawPlaying && task.sawProgress && !view.loading) {
          phase = 'listening';
          message = '';
          render();
          return;
        }
        // A slow download can take longer than the old 8/12-second deadlines.
        // Never toggle Pause/Play while the site is loading or preparing playback.
        message = view.loading ? 'Плеер загружает запись. Жду фактического начала воспроизведения.' : 'Жду, пока плеер начнёт воспроизведение.';
        if (view.play && !view.play.disabled && !view.loading && !task.sawProgress && now - task.playAt > 2500 && task.playAttempts < 3) {
          task.playAt = now;
          task.playAttempts++;
          view.play.click();
        }
        render();
        return;
      }
      if (task.finishingLocked || (seek.disabled && current > 0.02)) {
        // Finish a partially played mandatory first listen through the normal player,
        // then rewind only after the site itself unlocks seeking.
        if (seek.disabled) {
          task.finishingLocked = true;
          message = 'Пока перемотка заблокирована. Завершаю текущий проход, затем запущу запись с начала.';
          if (view.play && !view.play.disabled && !view.loading && now - (task.finishPlayAt || 0) > 2500) {
            task.finishPlayAt = now;
            view.play.click();
          }
          render();
          return;
        }
        task.finishingLocked = false;
        if (view.pause) { view.pause.click(); return; }
      }
      if (view.loading || view.pause || !view.play || view.play.disabled) {
        message = 'Жду готовности плеера.';
        render();
        return;
      }
      if (!task.zeroed) {
        if (!seek.disabled) {
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
          setter.call(seek, String(Number(seek.min) || 0));
          seek.dispatchEvent(new Event('input', { bubbles: true }));
          seek.dispatchEvent(new Event('change', { bubbles: true }));
        }
        task.zeroed = true;
        task.zeroAt = now;
        return;
      }
      // Observe the reset in the rendered player before starting; do not time the recording by duration.
      if (current > 0.02) {
        if (now - task.zeroAt > 2000) fail('Плеер не вернулся к началу. Перемести дорожку в начало и нажми «Повторить запись».');
        return;
      }
      if (now - task.zeroAt < 200) return;
      phase = 'loading';
      task.playClicked = true;
      task.playAt = now;
      task.playAttempts++;
      message = 'Запускаю запись. Если аудио ещё загружается, дождусь начала воспроизведения.';
      view.play.click();
      render();
      return;
    }
    if (phase !== 'listening' || !seek || duration <= 0) return;
    const current = Number(seek.value);
    if (view.pause) task.sawPlaying = true;
    if (current > 0.02) task.sawProgress = true;
    progress = Math.max(0, Math.min(100, Math.floor(current / duration * 100)));
    if (task.sawPlaying && task.sawProgress && !view.loading && !view.fieldset.disabled && view.play && current >= duration - 0.04) {
      phase = 'question';
      message = '';
    } else {
      message = view.loading ? 'Аудио загружается; жду продолжения.' : view.play && task.sawProgress ? 'Запись на паузе. Продолжи её плеером слева или нажми R для повтора.' : '';
    }
    render();
  }

  async function choose(yes) {
    if (!active || phase !== 'question' || busy) return;
    let view = getView();
    if (!valid(view)) return;
    const choice = view.cards[index][yes ? 'yes' : 'no'];
    if (choice.disabled || view.fieldset.disabled) {
      fail('Ответы на странице пока заблокированы. Дождись полной загрузки и повтори запись.');
      return;
    }
    const token = epoch;
    const answeredIndex = index;
    busy = true;
    phase = 'answering';
    render();
    choice.click();
    const deadline = Date.now() + 1800;
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 60));
      view = getView();
      if (!valid(view, token)) return;
      if (view.cards[answeredIndex][yes ? 'yes' : 'no'].checked) break;
    }
    if (!valid(view, token)) return;
    if (!view.cards[answeredIndex][yes ? 'yes' : 'no'].checked) {
      fail('Сайт не подтвердил выбор ответа. Режим остановлен до проверки; ответы не отправлены.');
      return;
    }
    answers[answeredIndex] = yes;
    busy = false;
    if (answeredIndex < 3) {
      index++;
      phase = 'question';
    } else {
      phase = 'submitting';
      task.submitReadyAt = Date.now() + 350;
      task.submitDeadline = Date.now() + 8000;
      message = 'Все четыре ответа получены. 3 — вернуться к последнему вопросу, Esc — остановить отправку.';
    }
    render();
  }

  function advanceSubmit(view) {
    if (!valid(view) || phase !== 'submitting') return;
    if (Date.now() < task.submitReadyAt) return;
    const allMatch = answers.every((answer, i) => answer !== null && view.cards[i][answer ? 'yes' : 'no'].checked);
    if (!allMatch) {
      fail('Выбранные на странице ответы изменились. Проверь их вручную; автоматическая отправка остановлена.');
      return;
    }
    if (!view.submit || view.submit.disabled || view.submit.getAttribute('aria-disabled') === 'true') {
      if (Date.now() > task.submitDeadline) fail('Submit остаётся недоступным. Проверь сообщение сайта и отправь задание вручную.');
      return;
    }
    if (lastSubmitted === view.key || sessionStorage.getItem(`babel-eval-submitted-task:${view.taskId}`)) {
      fail('Для этого задания отправка уже была запущена. Проверь результат вручную.', true);
      return;
    }
    // Record before clicking: no second click on an old task after delays, errors, or reloads.
    lastSubmitted = view.key;
    sessionStorage.setItem(`babel-eval-submitted-task:${view.taskId}`, '1');
    store('submitted', lastSubmitted);
    phase = 'next';
    task.submittedAt = Date.now();
    message = 'Submit нажат один раз. Жду появления нового задания.';
    render();
    view.submit.click();
  }

  function tick() {
    if (disposed || !document.body) return;
    try {
      const view = getView();
      mount(view);
      if (!active) { render(); return; }
      if (!onWorkPage()) {
        stop('Режим выключен: страница задания закрыта.');
        return;
      }
      if (!view) {
        if (phase === 'next' && Date.now() - task.submittedAt > 30000) {
          message = 'Новое задание ещё не появилось. Жду; старое повторно не отправляется.';
          render();
        }
        return;
      }
      if (!task || view.key !== task.key) {
        if (candidateKey !== view.key) {
          candidateKey = view.key;
          candidateSince = Date.now();
          epoch++;
          busy = false;
          task = null;
          phase = 'waiting';
          message = 'Загружается следующее задание…';
          render();
          return;
        }
        if (Date.now() - candidateSince < 300) return;
        begin(view);
        return;
      }
      advanceAudio(view);
      advanceSubmit(view);
      if (phase === 'next' && Date.now() - task.submittedAt > 30000) {
        fail('После Submit страница не перешла к новому заданию. Проверь результат или ошибку сайта. Повторной автоматической отправки не будет.', true);
      }
    } catch (error) {
      if (active) fail(`Не удалось управлять заданием: ${error.message}`);
    }
  }

  function toggle() {
    if (active) { stop(); return; }
    if (!modes.select('quiz')) return;
    active = true;
    store('enabled', '1');
    message = '';
    task = null;
    phase = 'waiting';
    const view = getView();
    mount(view);
    if (view) begin(view);
    render();
  }

  function replay() {
    const view = getView();
    if (!active || !valid(view) || ui.replay.disabled || busy) return;
    begin(view, true);
  }

  function canGoBack() {
    return active && task && ((['question', 'answering'].includes(phase) && index > 0) || phase === 'submitting');
  }

  function previous() {
    if (!canGoBack() || !valid(getView())) return;
    // Cancel a pending answer confirmation or the short pre-submit window.
    // Answers remain selected; only the question pointer moves backwards.
    epoch++;
    busy = false;
    if (phase !== 'submitting') index--;
    phase = 'question';
    message = '';
    delete task.submitReadyAt;
    delete task.submitDeadline;
    render();
  }

  function eventKey(event) {
    return /^Numpad[123]$/.test(event.code) ? event.code.slice(-1) : event.code === 'KeyR' ? 'r' : event.key.toLowerCase();
  }

  function keydown(event) {
    if (!active || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || !document.hasFocus()) return;
    const target = event.target;
    if (target instanceof Element && target.closest('textarea,select,[contenteditable="true"],input:not([type="radio"]):not([type="range"]):not([type="button"])')) return;
    const key = eventKey(event);
    if (!['1', '2', '3', 'r', 'escape'].includes(key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat || held.has(key)) return;
    held.add(key);
    if (key === 'escape') stop();
    else if (key === 'r') replay();
    else if (key === '3') previous();
    else if (phase === 'question') void choose(key === '1');
  }

  function keyup(event) {
    held.delete(eventKey(event));
  }

  modes.register('quiz', () => stop());
  const clearHeld = () => held.clear();
  ui.toggle.addEventListener('click', toggle);
  ui.replay.addEventListener('click', replay);
  ui.previous.addEventListener('click', previous);
  for (const button of ui.options.querySelectorAll('button')) button.addEventListener('click', () => void choose(button.dataset.answer === 'yes'));
  document.addEventListener('keydown', keydown, true);
  document.addEventListener('keyup', keyup, true);
  window.addEventListener('blur', clearHeld);
  const interval = setInterval(tick, 100);
  window[INSTANCE] = {
    root,
    destroy() {
      disposed = true;
      epoch++;
      clearInterval(interval);
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('keyup', keyup, true);
      window.removeEventListener('blur', clearHeld);
      document.documentElement.removeAttribute('data-bha-active');
      for (const fieldset of marked) fieldset.removeAttribute('data-bha-questions');
      for (const block of markedText) block.removeAttribute('data-bha-source-text');
      root.remove();
      delete window[INSTANCE];
    }
  };
  tick();
})();

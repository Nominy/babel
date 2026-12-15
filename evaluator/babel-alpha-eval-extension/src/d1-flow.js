(() => {
  'use strict';
  // Both D1 modes use this exact native-write path. Only Auto can submit.
  window.__babelEvalD1Flow = function createD1Flow({bridge, requestD1, blank, sourceSignature, nativeAnswers, waitPlayback, show, renderChoices, reviewDecisions, notifyHuman, setPhase}) {
    return async function runTask(mode, signal) {
      if (!['semi','auto'].includes(mode)) throw Error('Unknown D1 mode.');
      const view=await bridge('snapshot',{},signal);
      if (!view.snapshot) throw Error('Открой загруженное задание Alpha Eval.');
      if (view.busy || !blank(view.snapshot)) throw Error('В текущем задании уже есть ответы или идёт отправка. Проверь его вручную.');
      setPhase('capture');show('Читаю исходную запись и текст задания…');
      const captured=await bridge('capture',{},signal),s=captured.snapshot;
      try {
        if (sourceSignature(s)!==sourceSignature(view.snapshot)) throw Error('Задание изменилось во время подготовки.');
        signal.throwIfAborted();
        // The native mandatory-listen gate also applies in Semi-Auto.
        await bridge('play',{lease:captured.lease},signal);
        setPhase('inference');show('D1 обрабатывает запись с правилами Library…');
        const reply=await requestD1({kind:'alpha-eval',snapshot:s,audio:captured.audio},signal);
        signal.throwIfAborted();const decision=reviewDecisions(s,reply);
        const latest=await bridge('snapshot',{},signal);
        if (!latest.snapshot || sourceSignature(latest.snapshot)!==sourceSignature(s) || !blank(latest.snapshot)) throw Error('Задание или ответы изменились во время расчёта. Результат отменён.');
        setPhase('playback');await waitPlayback(s,signal);
        signal.throwIfAborted();setPhase('filling');show('Выбираю уверенные ответы D1…');
        await bridge('apply',{lease:captured.lease,choices:decision.choices,partial:true},signal);
        signal.throwIfAborted();renderChoices(s,decision);
        if (mode==='auto'&&!decision.needsHuman) {
          setPhase('submit');show('Отправляю через штатную кнопку Submit…');
          await bridge('submit',{lease:captured.lease},signal);
        } else {
          setPhase('review');
          if(decision.needsHuman){show(`Нужен твой ответ: D1 не уверена (порог ${decision.threshold}%). Отмеченные вопросы оставлены пустыми. Выбери ответы и нажми Submit или 9.`);void notifyHuman(s);}
          else show('Ответы выбраны. Проверь их. Submit — кнопкой или клавишей 9.');
        }
        return s;
      } finally {void bridge('release',{lease:captured.lease}).catch(()=>{});}
    };
  };
})();

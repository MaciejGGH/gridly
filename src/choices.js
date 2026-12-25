/**
 * The buttons shown after a round is solved. They stay hidden until show().
 * `board` gets the focus back after a choice, if the keyboard was on the buttons.
 */
export function createChoices(board, { newRound, restart }) {
  const element = document.createElement('div');
  element.className = 'choices';
  element.hidden = true;
  element.innerHTML = `
    <button type="button" data-choice="new">New round</button>
    <button type="button" data-choice="restart">Restart round</button>
    <a class="button" href="#/">Back to games</a>`;

  for (const [name, run] of [['new', newRound], ['restart', restart]]) {
    element.querySelector(`[data-choice="${name}"]`).addEventListener('click', () => {
      const hadFocus = element.contains(document.activeElement);
      run();
      if (hadFocus) board.querySelector('[tabindex="0"]').focus();
    });
  }

  return {
    element,
    show() {
      const hadFocus = board.contains(document.activeElement);
      element.hidden = false;
      if (hadFocus) element.querySelector('button').focus();
    },
    hide() {
      element.hidden = true;
    },
  };
}

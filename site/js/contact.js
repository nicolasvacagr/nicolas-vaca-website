/* Contact page: quotes that stay with me, one at a time. */
(function () {
  'use strict';
  const Q = [
    ['You need to do at least a bit of what you care about now, as opposed to banking on finding time for it in the future, once the decks are clear and life\u2019s duties are out of the way. Life\u2019s duties will never be out of the way. And so if you really mean it when you say you\u2019d like to write a novel or spend more of your time with your ageing parents or fighting climate change (or having fun), at some point you\u2019re just going to have to start doing it.', 'Oliver Burkeman'],
    ['The loser has more in common with the winner than with the person sitting on the sidelines. The winner and the loser each had the courage to try. Both risked embarrassment. Both were willing to face uncertainty. Both were stubborn enough to continue. Success is endurance in disguise. It belongs to the person who can absorb the losses without absorbing the identity of \u2018loser.\u2019 The sidelines are safe, but sterile. Nothing grows there.', 'James Clear'],
    ['Most people never pick up the phone and call. Most people never ask. And that\u2019s what sometimes separates the people who do things from the people who just dream about them. You gotta act. And you gotta be willing to fail, you gotta be ready to crash and burn. I\u2019ve never found anyone who said no or hung up the phone when I called. I just asked.', 'Steve Jobs'],
    ['You cannot stay on the summit forever; you have to come down again. So why bother in the first place? Just this: What is above knows what is below, but what is below does not know what is above. One climbs, one sees. One descends, one sees no longer, but one has seen. There is an art of conducting oneself in the lower regions by the memory of what one saw higher up. When one can no longer see, one can at least still know.', 'Ren\u00e9 Daumal'],
    ['When you can, ask yourself if you want to before you do.', 'Matthew McConaughey'],
    ['The master in the art of living draws no distinction between his work and his play. His labor and his leisure, his mind and his body, his education and his recreation, his love and his religion. He hardly knows which is which. He simply pursues his vision of excellence through whatever he is doing. And leaves it up to others to decide whether he is working or playing. To himself he\u2019s always doing both.', 'Lawrence Pearsall Jacks'],
    ['If it is peace you want, seek to change yourself, not other people. It is easier to protect your feet with slippers than to carpet the whole of the earth.', 'Anthony de Mello'],
    ['Everybody\u2019s journey starts embarrassingly small. Have a little compassion for yourself. Have the humility to accept that the first step is going to be so small it almost wouldn\u2019t register on the ledger of accomplishments.', 'Chris Williamson'],
  ];
  const text = document.getElementById('q-text');
  const who = document.getElementById('q-who');
  const dots = document.getElementById('q-dots');
  if (!text) return;
  let i = 0;
  Q.forEach(() => dots.append(document.createElement('i')));
  function show(n, animate) {
    i = (n + Q.length) % Q.length;
    const apply = () => {
      text.textContent = '\u201C' + Q[i][0] + '\u201D';
      who.textContent = Q[i][1];
      Array.from(dots.children).forEach((d, k) => d.classList.toggle('on', k === i));
      text.classList.remove('swap');
    };
    if (animate) { text.classList.add('swap'); setTimeout(apply, 260); } else apply();
  }
  document.getElementById('q-prev').addEventListener('click', () => show(i - 1, true));
  document.getElementById('q-next').addEventListener('click', () => show(i + 1, true));
  show(0, false);
})();

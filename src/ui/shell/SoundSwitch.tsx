import { useEffect, useState } from 'preact/hooks';
import { sound } from '../../sound';
import { useTexts } from '../language';

/** Sound is off at every visit until the player asks for it. */
export function SoundSwitch({ isOver }: { isOver: boolean }) {
  const t = useTexts().bar;
  const [isOn, setOn] = useState(false);
  useEffect(() => {
    if (isOver) sound.play('dawn');
  }, [isOver]);
  return (
    <button
      type="button"
      className="sound"
      aria-pressed={isOn}
      // The browser allows sound only when the audio starts inside the click itself.
      onClick={() => setOn(sound.toggle())}
    >
      <svg viewBox="0 0 24 20" aria-hidden="true">
        <path d="M2 7h4l6-5v16l-6-5H2z" />
        <path d={isOn ? 'M15.5 6.5q3 3.5 0 7M18.5 3.5q6 6.5 0 13' : 'M16 7l6 6M22 7l-6 6'} />
      </svg>
      <span>{isOn ? t.soundOn : t.soundOff}</span>
    </button>
  );
}

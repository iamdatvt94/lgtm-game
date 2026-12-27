import { useEffect, useState } from 'preact/hooks';
import { useTexts } from '../language';
import type { CompanyProps } from './Company';

type Company = typeof import('./Company').Company;

/**
 * The strip under the bar. It has its height from the first moment, so nothing moves when the
 * company arrives in it, or when it never does.
 */
export function WorldSlot(props: CompanyProps) {
  const { label } = useTexts().company;
  const [Company, setCompany] = useState<Company | null>(null);

  useEffect(() => {
    // Without this file the strip stays empty, and the game does not need more.
    import('./Company').then(
      (file) => setCompany(() => file.Company),
      () => {},
    );
  }, []);

  return (
    <section className={`world at-${props.screen}`} aria-label={label}>
      {Company && <Company {...props} />}
    </section>
  );
}

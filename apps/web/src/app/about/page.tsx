import { TextPage } from '@/components/text-page';

export const metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <TextPage title="About GateFlow">
      <p>
        GateFlow is a learning project that builds a distributed API gateway and rate limiter from
        the ground up.
      </p>
      <p>It is under development and has not had the testing needed for production use.</p>
    </TextPage>
  );
}

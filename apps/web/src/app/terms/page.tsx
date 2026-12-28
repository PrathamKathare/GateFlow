import { TextPage } from '@/components/text-page';

export const metadata = { title: 'Terms' };

export default function TermsPage() {
  return (
    <TextPage title="Terms">
      <p>GateFlow is a demonstration project, offered as is with no uptime or data guarantees.</p>
      <p>Do not send it sensitive data or depend on it for production traffic.</p>
    </TextPage>
  );
}

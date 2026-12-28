import { TextPage } from '@/components/text-page';

export const metadata = { title: 'Privacy' };

export default function PrivacyPage() {
  return (
    <TextPage title="Privacy">
      <p>An account stores your email address and a hash of your password.</p>
      <p>Signing in sets one cookie that keeps your session. It is not used for tracking.</p>
      <p>Server logs record requests, including your IP address, to debug and limit abuse.</p>
    </TextPage>
  );
}

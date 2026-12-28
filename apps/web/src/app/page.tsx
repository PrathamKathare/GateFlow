import {
  Architecture,
  CallToAction,
  Features,
  Hero,
  Platform,
} from '@/components/landing/sections';
import { SiteFooter, SiteNav } from '@/components/site';

export default function HomePage() {
  return (
    <>
      <SiteNav />
      <main>
        <Hero />
        <Features />
        <Platform />
        <Architecture />
        <CallToAction />
      </main>
      <SiteFooter />
    </>
  );
}

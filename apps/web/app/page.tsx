import {
  FaqSection,
  Footer,
  Hero,
  HowItWorks,
  Navbar,
  SmoothScroll,
  TogetherBand,
  ToolsSection,
} from "@/modules/home";

export default function Page() {
  return (
    <main className="min-h-screen bg-cloud text-night">
      <SmoothScroll />
      <Navbar />
      <Hero />
      <TogetherBand />
      <HowItWorks />
      <ToolsSection />
      <FaqSection />
      <Footer />
    </main>
  );
}
